import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate, useParams, useSearchParams } from "react-router-dom";
import AccountBalanceWalletRoundedIcon from "@mui/icons-material/AccountBalanceWalletRounded";
import AddToHomeScreenRoundedIcon from "@mui/icons-material/AddToHomeScreenRounded";
import AutoAwesomeRoundedIcon from "@mui/icons-material/AutoAwesomeRounded";
import CallRoundedIcon from "@mui/icons-material/CallRounded";
import CameraAltRoundedIcon from "@mui/icons-material/CameraAltRounded";
import CardGiftcardRoundedIcon from "@mui/icons-material/CardGiftcardRounded";
import ChatRoundedIcon from "@mui/icons-material/ChatRounded";
import CheckCircleRoundedIcon from "@mui/icons-material/CheckCircleRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import CollectionsRoundedIcon from "@mui/icons-material/CollectionsRounded";
import DescriptionRoundedIcon from "@mui/icons-material/DescriptionRounded";
import EmergencyRoundedIcon from "@mui/icons-material/EmergencyRounded";
import HomeRoundedIcon from "@mui/icons-material/HomeRounded";
import MedicalServicesRoundedIcon from "@mui/icons-material/MedicalServicesRounded";
import NotificationsActiveRoundedIcon from "@mui/icons-material/NotificationsActiveRounded";
import NotificationsOffRoundedIcon from "@mui/icons-material/NotificationsOffRounded";
import PictureAsPdfRoundedIcon from "@mui/icons-material/PictureAsPdfRounded";
import ReceiptLongRoundedIcon from "@mui/icons-material/ReceiptLongRounded";
import SavingsRoundedIcon from "@mui/icons-material/SavingsRounded";
import ShareRoundedIcon from "@mui/icons-material/ShareRounded";
import UploadFileRoundedIcon from "@mui/icons-material/UploadFileRounded";
import VerifiedUserRoundedIcon from "@mui/icons-material/VerifiedUserRounded";
import {
  Alert,
  Avatar,
  Box,
  Button,
  Checkbox,
  Chip,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  IconButton,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import SignaturePad from "@/pages/claims/SignaturePad";
import {
  crmPortalPreviewDashboard,
  customerPortalBootstrap,
  customerPortalCoverageCheck,
  customerPortalCreateBooking,
  customerPortalDashboard,
  customerPortalDeleteChatMessage,
  customerPortalDocumentUrl,
  customerPortalEngageProposal,
  customerPortalListChatMessages,
  customerPortalMarkPwaInstalled,
  customerPortalPrecheckClaim,
  customerPortalPushConfig,
  customerPortalPushState,
  customerPortalPushSubscribe,
  customerPortalPushUnsubscribe,
  customerPortalRequestCoverageReview,
  customerPortalSendChatMessage,
  customerPortalSubmitClaim,
  customerPortalUpdateChatMessage,
  customerPortalUploadFamilyDoc,
  customerPortalVerify,
  portalAssetUrl,
  portalError,
  portalManifestUrl,
} from "@/services/customer-portal-service";
import { PORTAL_PUSH_ACTIVE_KEY } from "@/services/web-push-service";
import {
  getClaimChecklistByVisitType,
  isIosSafari,
  isStandalonePwa,
  supportsCustomerWebPush,
  urlBase64ToUint8Array,
  useDynamicPortalManifest,
} from "@/utils/portal-pwa";
import PortalBookingPanel from "./PortalBookingPanel";
import PortalChatView from "./PortalChatView";
import PortalConsentDialog from "./PortalConsentDialog";
import PortalInstallCard from "./PortalInstallCard";
import PortalInstallPrompt from "./PortalInstallPrompt";
import PortalMultiCameraDialog from "./PortalMultiCameraDialog";
import PortalPensionIntakeDialog from "./PortalPensionIntakeDialog";
import "./portal.css";

const VERIFY_LABELS = {
  PHONE_LAST4: "휴대폰 뒷자리 4자리",
  BIRTH_6: "생년월일 6자리 (예: 850307)",
  PIN: "설계사가 안내한 숫자 4자리 PIN",
  NAME: "본인 성명",
};

const TRACKER_STEPS = [
  { key: "SUBMITTED", label: "서류 접수" },
  { key: "REVIEWING", label: "설계사 확인" },
  { key: "SENT_TO_INSURER", label: "보험사 발송" },
  { key: "PAID", label: "지급 완료" },
];

function trackerStepClass(currentStatus, stepKey) {
  if (currentStatus === "SUPPLEMENT_REQUIRED") {
    if (stepKey === "SUBMITTED") return "done";
    if (stepKey === "REVIEWING") return "warn";
    return "";
  }
  const order = ["SUBMITTED", "REVIEWING", "SENT_TO_INSURER", "PAID"];
  const currentIdx = order.indexOf(currentStatus);
  const stepIdx = order.indexOf(stepKey);
  if (stepIdx < currentIdx) return "done";
  if (stepIdx === currentIdx) return currentStatus === "PAID" ? "done" : "current";
  return "";
}

function formatWon(value) {
  const num = Number(value || 0);
  if (!num) return "—";
  return `${num.toLocaleString("ko-KR")}원`;
}

const VALID_PORTAL_TABS = new Set(["home", "chat", "proposals", "claim", "wallet", "care"]);

const CUSTOMER_CHAT_QUICK_REPLIES = [
  "안녕하세요! 궁금한 점이 있어요 😊",
  "보험금 청구 서류 문의드려요",
  "내 보장 내용 같이 봐주세요",
  "통화 가능하신 시간 여쭤봐요",
];

export default function CustomerPortalPage({ previewMode = false }) { // eslint-disable-line react/prop-types
  const { token } = useParams();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const initialTab = searchParams.get("tab") || "home";
  const previewChatRef = useRef(null);
  const [bootstrap, setBootstrap] = useState(null);
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [tab, setTab] = useState(VALID_PORTAL_TABS.has(initialTab) ? initialTab : "home");
  const [pushState, setPushState] = useState({
    checked: false,
    supported: false,
    configured: false,
    publicKey: null,
    subscribed: false,
    permission: "default",
    busy: false,
    message: "",
  });

  // Verification form
  const [verifier, setVerifier] = useState("");
  const [consentAgreed, setConsentAgreed] = useState(true);
  const [verifying, setVerifying] = useState(false);

  // Proposal viewer modal
  const [viewingProposal, setViewingProposal] = useState(null);
  const [proposalViewMode, setProposalViewMode] = useState("mobile");
  const [reactionNote, setReactionNote] = useState("");
  const [reactionSent, setReactionSent] = useState("");
  const sessionKeyRef = useRef("");

  // SOS dialog
  const [sosOpen, setSosOpen] = useState(false);

  // Claim wizard
  const [visitType, setVisitType] = useState("OUTPATIENT");
  const [accidentType, setAccidentType] = useState("질병");
  const [accidentDate, setAccidentDate] = useState("");
  const [hospitalName, setHospitalName] = useState("");
  const [diagnosisSummary, setDiagnosisSummary] = useState("");
  const [bankName, setBankName] = useState("");
  const [bankAccount, setBankAccount] = useState("");
  const [accountHolder, setAccountHolder] = useState("");
  const [signature, setSignature] = useState("");
  const [claimConsent, setClaimConsent] = useState(false);
  const [claimFiles, setClaimFiles] = useState([]); // { id, file, docKind, previewUrl }
  const claimPreviewUrlsRef = useRef([]);
  const [cameraOpen, setCameraOpen] = useState(false);
  const fallbackCameraInputRef = useRef(null);
  const [precheck, setPrecheck] = useState(null);
  const [prechecking, setPrechecking] = useState(false);
  const [submittingClaim, setSubmittingClaim] = useState(false);
  const [claimMsg, setClaimMsg] = useState({ type: "", text: "" });

  // Family upload
  const [familyRel, setFamilyRel] = useState("배우자");
  const [familyName, setFamilyName] = useState("");
  const [familyMemo, setFamilyMemo] = useState("");
  const [familyFile, setFamilyFile] = useState(null);
  const [uploadingFamily, setUploadingFamily] = useState(false);
  const [familyMsg, setFamilyMsg] = useState("");

  // Coverage check
  const [covQuestion, setCovQuestion] = useState("");
  const [covBusy, setCovBusy] = useState(false);
  const [covMsg, setCovMsg] = useState("");

  // Referral copy feedback
  const [refCopied, setRefCopied] = useState(false);
  const [installSignal, setInstallSignal] = useState(0);
  const [consentDialogMode, setConsentDialogMode] = useState(null);
  const consentAutoOpenedRef = useRef(false);
  const [pensionDialogOpen, setPensionDialogOpen] = useState(false);
  const pensionAutoOpenedRef = useRef(false);
  const [chatUnread, setChatUnread] = useState(0);
  const [chatPrefill, setChatPrefill] = useState("");
  const familyUploadRef = useRef(null);
  const familyRelInitRef = useRef(false);

  const openChatWithPrefill = useCallback((text) => {
    setChatPrefill(String(text || ""));
    setTab("chat");
  }, []);

  const jumpToSelfPolicyUpload = useCallback(() => {
    setFamilyRel("본인");
    setTab("wallet");
    window.setTimeout(() => {
      familyUploadRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
    }, 120);
  }, []);

  const formatWalletPremium = (ct) => {
    if (ct?.payment_cycle === "PAID_UP") return "완납";
    if (ct?.payment_cycle === "SINGLE") {
      return ct?.premium ? `일시납 ${formatWon(ct.premium)}` : "일시납";
    }
    if (
      ct?.payment_cycle &&
      ct.payment_cycle !== "MONTHLY" &&
      ct.payment_cycle !== "UNKNOWN" &&
      ct?.premium
    ) {
      return `${ct.payment_cycle_label || ""} ${formatWon(ct.premium)} (월 환산 ${formatWon(ct.premium_monthly)})`.trim();
    }
    return `월 ${formatWon(ct?.premium_monthly || ct?.premium)}`;
  };

  const applyDashboardState = useCallback((data) => {
    setDashboard(data);
    setChatUnread(Number(data?.chat?.unread_count || 0));
    setAccountHolder((prev) => prev || data?.customer?.name || "");
    if (!familyRelInitRef.current && data?.wallet) {
      familyRelInitRef.current = true;
      if ((data.wallet.contracts || []).length === 0) {
        setFamilyRel("본인");
      }
    }
  }, []);

  const loadDashboard = useCallback(async () => {
    if (previewMode) {
      const data = await crmPortalPreviewDashboard();
      applyDashboardState(data);
      return data;
    }
    if (!token) return null;
    const data = await customerPortalDashboard(token);
    applyDashboardState(data);
    return data;
  }, [previewMode, token, applyDashboardState]);

  const fetchCustomerChatMessages = useCallback(
    async ({ afterId, beforeId, updatedSince, limit, markRead } = {}) => {
      if (previewMode) {
        if (!previewChatRef.current) {
          const agentLabel = dashboard?.agent?.display_name || "담당";
          const now = new Date().toISOString();
          previewChatRef.current = [
            {
              id: 1,
              customer_id: 0,
              sender_role: "AGENT",
              body: `안녕하세요! ${agentLabel} 설계사입니다 😊\n궁금한 보험 내용이나 병원 영수증 사진·파일을 카톡처럼 편하게 보내주세요.`,
              message_type: "TEXT",
              is_read: true,
              read_at: now,
              created_at: now,
              updated_at: now,
              attachments: [],
            },
          ];
        }
        const all = previewChatRef.current;
        const items = afterId ? all.filter((m) => m.id > afterId) : beforeId ? [] : all;
        return {
          items,
          has_more: false,
          last_read_by_other_id: all.length ? all[all.length - 1].id : 0,
          sync_cursor: all.length ? all[all.length - 1].updated_at || all[all.length - 1].created_at : null,
        };
      }
      const params = { limit: limit || 80, mark_read: markRead !== false };
      if (afterId) params.after_id = afterId;
      if (beforeId) params.before_id = beforeId;
      if (updatedSince) params.updated_since = updatedSince;
      return customerPortalListChatMessages(token, params);
    },
    [previewMode, token, dashboard?.agent?.display_name],
  );

  const sendCustomerChatMessage = useCallback(
    async ({ body, files }) => {
      if (previewMode) {
        const list = previewChatRef.current || [];
        const nextId = (list.length ? list[list.length - 1].id : 0) + 1;
        const now = new Date().toISOString();
        const atts = (files || []).map((f, idx) => ({
          id: nextId * 100 + idx,
          kind: (f.type || "").startsWith("image/") ? "IMAGE" : "FILE",
          filename: f.name,
          content_type: f.type || "application/octet-stream",
          size_bytes: f.size || 0,
          url: URL.createObjectURL(f),
        }));
        const created = {
          id: nextId,
          customer_id: 0,
          sender_role: "CUSTOMER",
          body: body || "",
          message_type: atts.length ? (body ? "MIXED" : atts[0].kind) : "TEXT",
          is_read: false,
          read_at: null,
          created_at: now,
          attachments: atts,
        };
        previewChatRef.current = [...list, created];
        return created;
      }
      return customerPortalSendChatMessage(token, { body, files });
    },
    [previewMode, token],
  );

  const editCustomerChatMessage = useCallback(
    async (messageId, body) => {
      if (previewMode) {
        const now = new Date().toISOString();
        let updated = null;
        previewChatRef.current = (previewChatRef.current || []).map((m) => {
          if (m.id !== messageId) return m;
          updated = { ...m, body, is_edited: true, edited_at: now, updated_at: now };
          return updated;
        });
        return updated;
      }
      return customerPortalUpdateChatMessage(token, messageId, body);
    },
    [previewMode, token],
  );

  const deleteCustomerChatMessage = useCallback(
    async (messageId) => {
      if (previewMode) {
        const now = new Date().toISOString();
        let deleted = null;
        previewChatRef.current = (previewChatRef.current || []).map((m) => {
          if (m.id !== messageId) return m;
          deleted = {
            ...m,
            body: "",
            message_type: "DELETED",
            attachments: [],
            is_deleted: true,
            deleted_at: now,
            updated_at: now,
          };
          return deleted;
        });
        return deleted;
      }
      return customerPortalDeleteChatMessage(token, messageId);
    },
    [previewMode, token],
  );

  // Periodically refresh unread chat count when not on the chat tab
  useEffect(() => {
    if (
      previewMode ||
      !bootstrap?.authenticated ||
      !token ||
      tab === "chat" ||
      Boolean(consentDialogMode) ||
      pensionDialogOpen ||
      cameraOpen
    ) {
      return undefined;
    }
    const timer = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        loadDashboard().catch(() => {});
      }
    }, 20000);
    return () => window.clearInterval(timer);
  }, [
    previewMode,
    bootstrap?.authenticated,
    token,
    tab,
    consentDialogMode,
    pensionDialogOpen,
    cameraOpen,
    loadDashboard,
  ]);

  useEffect(() => {
    if (tab === "chat") {
      setChatUnread(0);
    }
  }, [tab]);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError("");
    if (previewMode) {
      loadDashboard()
        .then((data) => {
          if (!active) return;
          setBootstrap({ authenticated: true, agent: data?.agent, customer_masked_name: "홍*동" });
        })
        .catch((err) => {
          if (active) setError(portalError(err));
        })
        .finally(() => {
          if (active) setLoading(false);
        });
      return () => {
        active = false;
      };
    }
    customerPortalBootstrap(token)
      .then(async (boot) => {
        if (!active) return;
        setBootstrap(boot);
        if (boot.authenticated) {
          await loadDashboard();
        }
      })
      .catch((err) => {
        if (active) setError(portalError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [previewMode, token, loadDashboard]);

  // Proposal viewer heartbeat
  useEffect(() => {
    if (previewMode || !viewingProposal || !token) return undefined;
    const key = sessionKeyRef.current || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    sessionKeyRef.current = key;
    customerPortalEngageProposal(token, viewingProposal.id, {
      session_key: key,
      event: "OPEN",
      page_no: 1,
      delta_seconds: 0,
    }).catch(() => {});

    const timer = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      customerPortalEngageProposal(token, viewingProposal.id, {
        session_key: key,
        event: "HEARTBEAT",
        page_no: 1,
        delta_seconds: 15,
      }).catch(() => {});
    }, 15000);
    return () => window.clearInterval(timer);
  }, [previewMode, viewingProposal, token]);

  const agent = dashboard?.agent || bootstrap?.agent;
  const themeColor = agent?.theme_color || "#1565c0";

  useDynamicPortalManifest({
    manifestUrl: token ? portalManifestUrl("c", token, agent?.avatar_version || "") : null,
    title: agent ? `${agent.display_name} 설계사 · 내 보험비서` : "내 보험비서",
    themeColor,
    iconUrl: agent?.avatar_icon_urls?.["64"] ? portalAssetUrl(agent.avatar_icon_urls["64"]) : null,
    appleTouchIconUrl: agent?.avatar_icon_urls?.["180"] ? portalAssetUrl(agent.avatar_icon_urls["180"]) : null,
  });

  const checkCustomerPushState = useCallback(async (isActiveRef = { current: true }) => {
    if (previewMode || !bootstrap?.authenticated || !token) return;
    const supported = supportsCustomerWebPush();
    if (!supported) {
      if (isActiveRef.current) {
        setPushState((s) => ({ ...s, checked: true, supported: false }));
      }
      return;
    }
    const enabledKey = `bj-portal-push-enabled:${token}`;
    const disabledKey = `bj-portal-push-disabled:${token}`;
    const readFlag = (key) => {
      try {
        return window.localStorage.getItem(key) === "1";
      } catch {
        return false;
      }
    };
    const writeFlag = (key, val) => {
      try {
        if (val) window.localStorage.setItem(key, "1");
        else window.localStorage.removeItem(key);
      } catch {
        // ignore storage errors
      }
    };
    try {
      const cfg = await customerPortalPushConfig(token);
      const configured = Boolean(cfg?.enabled && cfg?.public_key);
      let reg = await navigator.serviceWorker.getRegistration("/");
      if (!reg) {
        reg = await navigator.serviceWorker
          .register("/push-service-worker.js", { scope: "/", updateViaCache: "none" })
          .catch(() => null);
      }
      if (reg) {
        await navigator.serviceWorker.ready.catch(() => {});
      }
      let sub = reg ? await reg.pushManager.getSubscription() : null;
      let serverSubscribed = false;
      if (sub?.endpoint) {
        const st = await customerPortalPushState(token, sub.endpoint).catch(() => ({ subscribed: false }));
        serverSubscribed = Boolean(st?.subscribed);
      }

      const explicitlyDisabled = readFlag(disabledKey);
      const previouslyEnabled = readFlag(enabledKey);

      // If browser permission is granted and the user didn't explicitly disable notifications,
      // automatically recover / sync the subscription so reopening the app never loses alerts.
      if (
        configured &&
        Notification.permission === "granted" &&
        !explicitlyDisabled &&
        (!sub || !serverSubscribed) &&
        (previouslyEnabled || Boolean(sub))
      ) {
        try {
          if (!reg) {
            reg = await navigator.serviceWorker.register("/push-service-worker.js", { scope: "/", updateViaCache: "none" });
            await navigator.serviceWorker.ready;
          }
          if (!sub && reg) {
            sub = await reg.pushManager.subscribe({
              userVisibleOnly: true,
              applicationServerKey: urlBase64ToUint8Array(cfg.public_key),
            });
          }
          if (sub) {
            await customerPortalPushSubscribe(token, sub.toJSON());
            serverSubscribed = true;
            writeFlag(enabledKey, true);
            writeFlag(PORTAL_PUSH_ACTIVE_KEY, true);
          }
        } catch {
          // Silent auto-recovery failure falls back to showing the opt-in banner.
        }
      }

      const subscribed = Boolean(sub && serverSubscribed && Notification.permission === "granted");
      if (subscribed) {
        writeFlag(enabledKey, true);
        writeFlag(disabledKey, false);
        writeFlag(PORTAL_PUSH_ACTIVE_KEY, true);
      }
      if (isActiveRef.current) {
        setPushState((s) => ({
          ...s,
          checked: true,
          supported: true,
          configured,
          publicKey: cfg?.public_key || null,
          permission: Notification.permission,
          subscribed,
        }));
      }
    } catch {
      if (isActiveRef.current) {
        setPushState((s) => ({ ...s, checked: true, supported: true, configured: false }));
      }
    }
  }, [previewMode, bootstrap?.authenticated, token]);

  useEffect(() => {
    if (!bootstrap?.authenticated || !token) return undefined;
    const activeRef = { current: true };
    checkCustomerPushState(activeRef);
    const onVisibility = () => {
      if (document.visibilityState === "visible") {
        checkCustomerPushState(activeRef);
      }
    };
    document.addEventListener("visibilitychange", onVisibility);
    return () => {
      activeRef.current = false;
      document.removeEventListener("visibilitychange", onVisibility);
    };
  }, [bootstrap?.authenticated, token, checkCustomerPushState]);

  const handleEnablePush = async () => {
    if (!pushState.publicKey || !token) return;
    setPushState((s) => ({ ...s, busy: true, message: "" }));
    try {
      const permission = await Notification.requestPermission();
      if (permission !== "granted") {
        setPushState((s) => ({
          ...s,
          busy: false,
          permission,
          message: "브라우저 알림 권한이 허용되지 않았습니다. 사이트 설정에서 알림을 허용해 주세요.",
        }));
        return;
      }
      const reg = await navigator.serviceWorker.register("/push-service-worker.js", { scope: "/", updateViaCache: "none" });
      await navigator.serviceWorker.ready;
      const existing = await reg.pushManager.getSubscription();
      const sub = existing || (await reg.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: urlBase64ToUint8Array(pushState.publicKey),
      }));
      await customerPortalPushSubscribe(token, sub.toJSON());
      try {
        window.localStorage.setItem(`bj-portal-push-enabled:${token}`, "1");
        window.localStorage.removeItem(`bj-portal-push-disabled:${token}`);
        window.localStorage.setItem(PORTAL_PUSH_ACTIVE_KEY, "1");
      } catch {
        // ignore storage errors
      }
      setPushState((s) => ({
        ...s,
        busy: false,
        permission: "granted",
        subscribed: true,
        message: "알림이 켜졌어요! 이제 새 메시지·제안서·청구 완료 소식을 바로 알려드릴게요.",
      }));
    } catch (err) {
      setPushState((s) => ({
        ...s,
        busy: false,
        message: portalError(err),
      }));
    }
  };

  const handleDisablePush = async () => {
    if (!token) return;
    if (!window.confirm("푸시 알림을 끄시겠습니까? 새 메시지·제안서·청구 안내를 바로 받지 못할 수 있습니다.")) {
      return;
    }
    setPushState((s) => ({ ...s, busy: true, message: "" }));
    try {
      const reg = await navigator.serviceWorker.getRegistration("/");
      const sub = reg ? await reg.pushManager.getSubscription() : null;
      if (sub?.endpoint) {
        await customerPortalPushUnsubscribe(token, sub.endpoint).catch(() => {});
      }
      try {
        window.localStorage.setItem(`bj-portal-push-disabled:${token}`, "1");
        window.localStorage.removeItem(`bj-portal-push-enabled:${token}`);
      } catch {
        // ignore storage errors
      }
      setPushState((s) => ({
        ...s,
        busy: false,
        subscribed: false,
        message: "알림을 껐습니다. 언제든 다시 켜실 수 있습니다.",
      }));
    } catch (err) {
      setPushState((s) => ({ ...s, busy: false, message: portalError(err) }));
    }
  };

  const checklist = useMemo(() => getClaimChecklistByVisitType(visitType), [visitType]);

  const handleVerify = async (e) => {
    e.preventDefault();
    if (!consentAgreed) {
      setError("개인정보 수집·이용에 동의해 주세요.");
      return;
    }
    setVerifying(true);
    setError("");
    try {
      await customerPortalVerify(token, verifier.trim(), consentAgreed);
      setBootstrap((prev) => (prev ? { ...prev, authenticated: true } : prev));
      await loadDashboard();
    } catch (err) {
      setError(portalError(err));
    } finally {
      setVerifying(false);
    }
  };

  const handleOpenProposal = (prop) => {
    sessionKeyRef.current = `${prop.id}-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
    setProposalViewMode("mobile");
    setReactionNote("");
    setReactionSent("");
    setViewingProposal(prop);
  };

  const handleProposalReaction = async (reaction) => {
    if (!viewingProposal) return;
    if (previewMode) {
      setReactionSent("미리보기 모드입니다. 실제 고객이 누르면 담당 설계사에게 실시간 알림이 전달됩니다!");
      return;
    }
    try {
      await customerPortalEngageProposal(token, viewingProposal.id, {
        session_key: sessionKeyRef.current || `${viewingProposal.id}-${Date.now()}`,
        event: "REACTION",
        page_no: 1,
        delta_seconds: 0,
        reaction,
        reaction_note: reactionNote.trim(),
      });
      setReactionSent("담당 설계사에게 의견이 바로 전달되었습니다!");
    } catch (err) {
      setReactionSent(portalError(err));
    }
  };

  useEffect(() => {
    return () => {
      claimPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      claimPreviewUrlsRef.current = [];
    };
  }, []);

  useEffect(() => {
    if (
      consentAutoOpenedRef.current ||
      !dashboard ||
      searchParams.get("consent") !== "1" ||
      dashboard.consent?.is_completed
    ) {
      return;
    }
    consentAutoOpenedRef.current = true;
    setConsentDialogMode("default");
  }, [dashboard, searchParams]);

  useEffect(() => {
    if (
      previewMode ||
      pensionAutoOpenedRef.current ||
      !dashboard?.pension_intake_enabled ||
      searchParams.get("action") !== "pension"
    ) {
      return;
    }
    pensionAutoOpenedRef.current = true;
    setPensionDialogOpen(true);
  }, [dashboard, previewMode, searchParams]);

  const handleAddClaimFiles = (docKind, fileList) => {
    const incoming = Array.from(fileList || []);
    if (!incoming.length) return;
    setClaimFiles((prev) => {
      const remaining = Math.max(0, 20 - prev.length);
      if (remaining === 0) return prev;
      const added = incoming.slice(0, remaining).map((file) => {
        const isImage = (file.type || "").startsWith("image/");
        const previewUrl = isImage ? URL.createObjectURL(file) : "";
        if (previewUrl) claimPreviewUrlsRef.current.push(previewUrl);
        return {
          id: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
          file,
          docKind: docKind || "AUTO",
          previewUrl,
        };
      });
      return [...prev, ...added];
    });
    setPrecheck(null);
  };

  const handleRemoveClaimFile = (entryId) => {
    setClaimFiles((prev) => {
      const target = prev.find((item) => item.id === entryId);
      if (target?.previewUrl) {
        URL.revokeObjectURL(target.previewUrl);
        claimPreviewUrlsRef.current = claimPreviewUrlsRef.current.filter((u) => u !== target.previewUrl);
      }
      return prev.filter((item) => item.id !== entryId);
    });
    setPrecheck(null);
  };

  const handleClearClaimFiles = () => {
    claimPreviewUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    claimPreviewUrlsRef.current = [];
    setClaimFiles([]);
    setPrecheck(null);
  };

  const handleRunPrecheck = async () => {
    if (!claimFiles.length) return;
    setPrechecking(true);
    try {
      const res = await customerPortalPrecheckClaim(
        token,
        visitType,
        claimFiles.map((item) => item.file),
        claimFiles.map((item) => item.docKind),
      );
      setPrecheck(res);
    } catch (err) {
      setClaimMsg({ type: "error", text: portalError(err) });
    } finally {
      setPrechecking(false);
    }
  };

  const handleSubmitClaim = async (e) => {
    e.preventDefault();
    if (previewMode) {
      setClaimMsg({ type: "info", text: "미리보기 화면에서는 실제 청구가 접수되지 않습니다. (실제 고객 링크에서 접수 가능)" });
      return;
    }
    if (!claimFiles.length) {
      setClaimMsg({ type: "warning", text: "청구 서류 사진 또는 PDF를 1개 이상 추가해 주세요." });
      return;
    }
    if (!claimConsent) {
      setClaimMsg({ type: "warning", text: "청구 서류 전송 및 개인정보 처리에 동의해 주세요." });
      return;
    }
    setSubmittingClaim(true);
    setClaimMsg({ type: "", text: "" });
    try {
      await customerPortalSubmitClaim(
        token,
        {
          visit_type: visitType,
          accident_type: accidentType,
          accident_date: accidentDate,
          hospital_name: hospitalName,
          diagnosis_summary: diagnosisSummary,
          bank_name: bankName,
          bank_account: bankAccount,
          account_holder: accountHolder,
          signature_data_url: signature,
          consent_agreed: true,
        },
        claimFiles.map((item) => item.file),
        claimFiles.map((item) => item.docKind),
      );
      handleClearClaimFiles();
      setSignature("");
      setHospitalName("");
      setDiagnosisSummary("");
      setClaimConsent(false);
      setClaimMsg({ type: "success", text: "보험금 청구 서류가 안전하게 접수되었습니다! 담당 설계사가 바로 확인해 드립니다." });
      await loadDashboard();
    } catch (err) {
      setClaimMsg({ type: "error", text: portalError(err) });
    } finally {
      setSubmittingClaim(false);
    }
  };

  const handleFamilyUpload = async (e) => {
    e.preventDefault();
    if (previewMode) {
      setFamilyMsg("미리보기 화면에서는 실제 파일이 저장되지 않습니다.");
      return;
    }
    if (!familyFile) return;
    setUploadingFamily(true);
    setFamilyMsg("");
    try {
      await customerPortalUploadFamilyDoc(token, {
        file: familyFile,
        familyRelation: familyRel,
        familyMemberName: familyName,
        memo: familyMemo,
      });
      setFamilyFile(null);
      setFamilyName("");
      setFamilyMemo("");
      setFamilyMsg("가족 증권이 담당 설계사 문서함에 안전하게 전달되었습니다.");
      await loadDashboard();
    } catch (err) {
      setFamilyMsg(portalError(err));
    } finally {
      setUploadingFamily(false);
    }
  };

  const handleCoverageCheck = async (e) => {
    e.preventDefault();
    if (previewMode) {
      setCovMsg("미리보기 모드에서는 샘플 안내만 표시됩니다.");
      return;
    }
    if (!covQuestion.trim()) return;
    setCovBusy(true);
    setCovMsg("");
    try {
      await customerPortalCoverageCheck(token, covQuestion.trim());
      setCovQuestion("");
      await loadDashboard();
    } catch (err) {
      setCovMsg(portalError(err));
    } finally {
      setCovBusy(false);
    }
  };

  const handleRequestCovReview = async (checkId) => {
    try {
      await customerPortalRequestCoverageReview(token, checkId);
      setCovMsg("담당 설계사에게 직접 확인 요청을 보냈습니다.");
      await loadDashboard();
    } catch (err) {
      setCovMsg(portalError(err));
    }
  };

  const handleShareReferral = async () => {
    const refUrl = `${window.location.origin}${dashboard?.referral?.path || ""}`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: `${agent?.display_name} 설계사 소개`,
          text: `제가 믿고 맡기는 ${agent?.display_name} 담당 설계사님을 소개해 드려요! 보험 점검이나 청구할 때 정말 든든합니다.`,
          url: refUrl,
        });
        return;
      } catch {
        // clipboard fallback
      }
    }
    try {
      await navigator.clipboard.writeText(refUrl);
      setRefCopied(true);
      window.setTimeout(() => setRefCopied(false), 1800);
    } catch {
      // ignore
    }
  };

  if (loading) {
    return (
      <Box sx={{ minHeight: "100dvh", display: "grid", placeItems: "center", bgcolor: "#f4f7fb" }}>
        <CircularProgress size={30} />
      </Box>
    );
  }

  if (!bootstrap && error) {
    return (
      <Box className="bj-portal-shell">
        <Box className="bj-portal-container" sx={{ pt: 8 }}>
          <Alert severity="warning">{error}</Alert>
        </Box>
      </Box>
    );
  }

  // Unverified Gate
  if (!bootstrap?.authenticated || !dashboard) {
    const hint = (bootstrap?.verify_modes || ["PHONE_LAST4"]).map((m) => VERIFY_LABELS[m] || m).join(" 또는 ");
    return (
      <Box className="bj-portal-shell" style={{ "--portal-theme": themeColor }}>
        <Box className="bj-portal-container" sx={{ pt: 4 }}>
          <Box
            className="bj-portal-hero"
            sx={{ background: `linear-gradient(135deg, ${themeColor} 0%, #0f172a 130%)` }}
          >
            <Stack direction="row" spacing={0.75} alignItems="center" justifyContent="space-between" mb={1}>
              <Chip
                size="small"
                icon={<VerifiedUserRoundedIcon sx={{ color: "#fff !important", fontSize: 16 }} />}
                label="고객 전용 보안 포털"
                sx={{ bgcolor: "rgba(255,255,255,0.2)", color: "#fff", fontWeight: 700 }}
              />
              {!isStandalonePwa() && (
                <Chip
                  size="small"
                  clickable
                  icon={<AddToHomeScreenRoundedIcon sx={{ color: "#fff !important", fontSize: 15 }} />}
                  label="앱 설치·홈 추가"
                  onClick={() => setInstallSignal((n) => n + 1)}
                  sx={{ bgcolor: "rgba(255,255,255,0.22)", color: "#fff", fontWeight: 700 }}
                />
              )}
            </Stack>
            <Stack direction="row" spacing={1.5} alignItems="center" sx={{ mt: 0.5 }}>
              <Avatar
                src={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : undefined}
                alt={agent?.display_name || "설계사"}
                sx={{
                  width: 52,
                  height: 52,
                  bgcolor: "rgba(255,255,255,0.22)",
                  border: "2px solid rgba(255,255,255,0.5)",
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {(agent?.display_name || "보").slice(0, 1)}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="h5" fontWeight={900}>
                  {bootstrap?.customer_masked_name}님의 내 보험비서
                </Typography>
                <Typography variant="body2" sx={{ opacity: 0.9, mt: 0.25 }}>
                  담당: {agent?.display_name} {agent?.affiliation ? `(${agent.affiliation})` : ""}
                </Typography>
              </Box>
            </Stack>
          </Box>

          <Box component="form" onSubmit={handleVerify} className="bj-portal-card">
            <Typography variant="subtitle1" fontWeight={800}>
              간편 본인확인
            </Typography>
            <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 2 }}>
              소중한 보험 정보 보호를 위해 1회만 확인합니다. (30일 유지)
            </Typography>
            {error && <Alert severity="error" sx={{ mb: 1.5 }}>{error}</Alert>}
            <Stack spacing={1.5}>
              <TextField
                label={hint}
                size="medium"
                fullWidth
                required
                value={verifier}
                onChange={(e) => setVerifier(e.target.value)}
                placeholder="숫자만 입력해 주세요"
                inputProps={{ autoComplete: "off" }}
              />
              <FormControlLabel
                control={
                  <Checkbox
                    checked={consentAgreed}
                    onChange={(e) => setConsentAgreed(e.target.checked)}
                  />
                }
                label={
                  <Typography variant="caption" color="text.secondary">
                    [필수] 본인확인 및 내 보험·청구 서류 조회를 위한 최소 개인정보 확인에 동의합니다.
                  </Typography>
                }
              />
              <Button
                type="submit"
                variant="contained"
                size="large"
                disabled={verifying || !verifier.trim()}
                sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.3 }}
              >
                {verifying ? "확인 중..." : "내 보험비서 열기"}
              </Button>
            </Stack>
          </Box>

          <PortalInstallCard
            agentName={agent?.display_name}
            appShortName={agent?.app_short_name || ""}
            agentAvatarUrl={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
            themeColor={themeColor}
            storageKey={`bj-install-c-${token}`}
            compact
            onOpenInstall={() => setInstallSignal((n) => n + 1)}
          />

          {agent?.phone && (
            <Box className="bj-portal-card" sx={{ textAlign: "center" }}>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 0.75 }}>
                본인확인이 잘 안 되시나요?
              </Typography>
              <Button component="a" href={`tel:${agent.phone}`} variant="outlined" startIcon={<CallRoundedIcon />} size="small">
                {agent.display_name} 설계사에게 전화하기
              </Button>
            </Box>
          )}
        </Box>

        <PortalInstallPrompt
          agentName={agent?.display_name}
          appShortName={agent?.app_short_name || ""}
          agentAvatarUrl={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
          themeColor={themeColor}
          storageKey={`bj-install-c-${token}`}
          autoOpen={searchParams.get("consent") !== "1"}
          openSignal={installSignal}
          onInstalled={() => customerPortalMarkPwaInstalled(token).catch(() => {})}
        />
      </Box>
    );
  }

  return (
    <Box
      className={`bj-portal-shell${tab === "chat" ? " chat-mode" : ""}`}
      style={{ "--portal-theme": themeColor }}
    >
      {previewMode && (
        <Box
          sx={{
            position: "sticky",
            top: 0,
            zIndex: 50,
            bgcolor: "#0f172a",
            color: "#ffffff",
            px: 1.5,
            py: 0.75,
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 1,
          }}
        >
          <Typography variant="caption" fontWeight={800} sx={{ lineHeight: 1.3 }}>
            고객 화면 미리보기 · 실제 고객에게 보이는 화면과 동일합니다 (샘플 데이터)
          </Typography>
          <Button
            size="small"
            variant="outlined"
            onClick={() => {
              if (window.opener) window.close();
              else navigate("/crm/portal");
            }}
            sx={{
              color: "#fff",
              borderColor: "rgba(255,255,255,0.4)",
              fontSize: 11,
              py: 0.2,
              px: 1,
              minWidth: 0,
              whiteSpace: "nowrap",
              flexShrink: 0,
            }}
          >
            닫기
          </Button>
        </Box>
      )}
      <Box className={`bj-portal-container${tab === "chat" ? " chat-mode" : ""}`}>
        {/* Shared Compact Agent Header (hidden on full-height 1:1 Chat tab) */}
        {tab !== "chat" && (
        <Box
          className="bj-portal-hero"
          sx={{ background: `linear-gradient(135deg, ${themeColor} 0%, #0f172a 130%)`, py: 2 }}
        >
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0 }}>
              <Avatar
                src={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : undefined}
                alt={agent?.display_name || "설계사"}
                sx={{
                  width: 48,
                  height: 48,
                  bgcolor: "rgba(255,255,255,0.22)",
                  border: "2px solid rgba(255,255,255,0.45)",
                  fontWeight: 900,
                  flexShrink: 0,
                }}
              >
                {(agent?.display_name || "보").slice(0, 1)}
              </Avatar>
              <Box sx={{ minWidth: 0 }}>
                <Typography variant="caption" sx={{ opacity: 0.85, fontWeight: 700 }} display="block" noWrap>
                  {agent?.affiliation || "보조개 고객 포털"}
                </Typography>
                <Typography variant="h6" fontWeight={900} noWrap>
                  {dashboard.customer?.name}님, 안녕하세요
                </Typography>
                <Typography variant="caption" sx={{ opacity: 0.9 }}>
                  담당 설계사: {agent?.display_name}
                </Typography>
              </Box>
            </Stack>
            <Stack spacing={0.75} alignItems="flex-end" sx={{ flexShrink: 0 }}>
              <Button
                size="small"
                variant="contained"
                color="error"
                onClick={() => setSosOpen(true)}
                startIcon={<EmergencyRoundedIcon />}
                sx={{ borderRadius: 99, fontWeight: 800, boxShadow: "none", flexShrink: 0 }}
              >
                긴급 SOS
              </Button>
              {dashboard.consent?.is_completed && (
                <Chip
                  size="small"
                  clickable
                  icon={<VerifiedUserRoundedIcon sx={{ color: "#fff !important", fontSize: 14 }} />}
                  label="보험업무 동의 완료"
                  onClick={() => setConsentDialogMode("default")}
                  sx={{ bgcolor: "rgba(34,197,94,0.45)", color: "#fff", fontWeight: 700, height: 24 }}
                />
              )}
              {pushState.subscribed && (
                <Chip
                  size="small"
                  clickable
                  disabled={pushState.busy}
                  icon={<NotificationsActiveRoundedIcon sx={{ color: "#fff !important", fontSize: 14 }} />}
                  label="알림 켜짐"
                  onClick={handleDisablePush}
                  sx={{ bgcolor: "rgba(34,197,94,0.4)", color: "#fff", fontWeight: 700, height: 24 }}
                />
              )}
              {!isStandalonePwa() && (
                <Chip
                  size="small"
                  clickable
                  icon={<AddToHomeScreenRoundedIcon sx={{ color: "#fff !important", fontSize: 14 }} />}
                  label="앱 설치·홈 추가"
                  onClick={() => setInstallSignal((n) => n + 1)}
                  sx={{ bgcolor: "rgba(255,255,255,0.2)", color: "#fff", fontWeight: 700, height: 24 }}
                />
              )}
            </Stack>
          </Stack>

          <div className="bj-portal-action-grid">
            {agent?.phone ? (
              <a className="bj-portal-hero-btn" href={`tel:${agent.phone}`}>
                <CallRoundedIcon fontSize="small" />
                전화 연결
              </a>
            ) : (
              <div className="bj-portal-hero-btn" style={{ opacity: 0.5 }}>
                <CallRoundedIcon fontSize="small" />
                전화
              </div>
            )}
            <button
              type="button"
              className="bj-portal-hero-btn"
              onClick={() => setTab("chat")}
              style={{ position: "relative" }}
            >
              <ChatRoundedIcon fontSize="small" sx={{ color: "#fee500" }} />
              1:1 채팅
              {chatUnread > 0 && (
                <span className="bj-portal-tab-badge" style={{ top: 5, right: 8 }}>
                  {chatUnread > 99 ? "99+" : chatUnread}
                </span>
              )}
            </button>
            <button type="button" className="bj-portal-hero-btn" onClick={() => setTab("claim")}>
              <MedicalServicesRoundedIcon fontSize="small" />
              보험금 청구
            </button>
          </div>
        </Box>
        )}

        {/* Customer Push Notification Opt-In Banner */}
        {pushState.checked && pushState.supported && pushState.configured && !pushState.subscribed && (
          <Alert
            severity="info"
            icon={<NotificationsActiveRoundedIcon />}
            sx={
              tab === "chat"
                ? { m: 0.75, mb: 0.5, py: 0.25, borderRadius: 2, alignItems: "center", flexShrink: 0 }
                : { mb: 1.5, borderRadius: 3, alignItems: "center" }
            }
            action={
              <Button
                size="small"
                variant="contained"
                disabled={pushState.busy}
                onClick={handleEnablePush}
                sx={{ borderRadius: 2, fontWeight: 800, whiteSpace: "nowrap", bgcolor: themeColor }}
              >
                {pushState.busy ? "설정 중..." : "알림 켜기"}
              </Button>
            }
          >
            <Typography variant="body2" fontWeight={800}>
              새 채팅·제안서·청구 알림 받기
            </Typography>
            <Typography variant="caption" color="text.secondary" display="block">
              알림을 허용하시면 설계사 1:1 메시지·제안서 도착·청구 진행 시 바로 알려드려요.
            </Typography>
          </Alert>
        )}
        {pushState.checked && !pushState.supported && isIosSafari() && !isStandalonePwa() && (
          <Alert
            severity="info"
            icon={<NotificationsOffRoundedIcon />}
            sx={{ mb: 1.5, borderRadius: 3, alignItems: "center" }}
            action={
              <Button
                size="small"
                variant="outlined"
                onClick={() => setInstallSignal((n) => n + 1)}
                sx={{ borderRadius: 2, fontWeight: 800, whiteSpace: "nowrap" }}
              >
                추가 방법
              </Button>
            }
          >
            <Typography variant="caption" fontWeight={700} display="block">
              홈 화면에 추가 후 열어주시면 아이폰에서도 푸시 알림을 받으실 수 있어요.
            </Typography>
          </Alert>
        )}
        {pushState.message && (
          <Alert
            severity={pushState.subscribed ? "success" : "info"}
            onClose={() => setPushState((s) => ({ ...s, message: "" }))}
            sx={{ mb: 1.5, borderRadius: 3 }}
          >
            {pushState.message}
          </Alert>
        )}

        {/* TAB: HOME */}
        {tab === "home" && (
          <>
            {!dashboard.consent?.is_completed && (
              <Box
                className="bj-portal-card"
                sx={{
                  border: `1.5px solid ${themeColor}`,
                  bgcolor: "#f0f7ff",
                }}
              >
                <Stack direction="row" spacing={1} alignItems="center" mb={0.75}>
                  <VerifiedUserRoundedIcon sx={{ color: themeColor }} />
                  <Typography variant="subtitle2" fontWeight={900}>
                    보험 관련 업무 전용 전자동의 요청
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25, lineHeight: 1.5 }}>
                  보조개에 저장되는 고객님 정보는 상담·보장분석·설계의뢰·계약관리·보험금 청구 등{" "}
                  <strong>보험 관련 업무에만</strong> 안전하게 활용됩니다. 1분 만에 자필 전자동의를 완료해 주세요.
                </Typography>
                <Button
                  fullWidth
                  variant="contained"
                  onClick={() => setConsentDialogMode("default")}
                  sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800 }}
                >
                  1분 전자동의 진행하기
                </Button>
              </Box>
            )}

            {dashboard.referral?.show_golden_banner && (
              <Box className="bj-portal-golden-card">
                <Stack direction="row" spacing={1} alignItems="center" mb={0.75}>
                  <CardGiftcardRoundedIcon color="warning" />
                  <Typography variant="subtitle2" fontWeight={900}>
                    보험금 지급이 완료되었어요!
                  </Typography>
                </Stack>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25 }}>
                  도움이 되셨다면 가족·지인에게 {agent?.display_name} 설계사님을 소개해 주세요.
                </Typography>
                <Button
                  fullWidth
                  variant="contained"
                  color="warning"
                  startIcon={<ShareRoundedIcon />}
                  onClick={handleShareReferral}
                  sx={{ borderRadius: 2.5, fontWeight: 800 }}
                >
                  {refCopied ? "추천 링크 복사 완료!" : "지인에게 설계사 소개하기"}
                </Button>
              </Box>
            )}

            {(dashboard.briefings || []).length > 0 && (
              <Box className="bj-portal-card">
                <Typography variant="subtitle2" fontWeight={800} sx={{ mb: 1 }}>
                  다가오는 내 보험 주요 일정
                </Typography>
                <Stack spacing={1}>
                  {dashboard.briefings.slice(0, 3).map((ev, idx) => (
                    <Box key={`${ev.kind}-${ev.date}-${idx}`} sx={{ p: 1.25, borderRadius: 2.5, bgcolor: "#f8fafc", border: "1px solid #e2e8f0" }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" mb={0.25}>
                        <Chip size="small" color={ev.d_day <= 14 ? "warning" : "primary"} label={`D-${ev.d_day}`} sx={{ height: 20, fontWeight: 800 }} />
                        <Typography variant="body2" fontWeight={800}>{ev.label}</Typography>
                        <Typography variant="caption" color="text.secondary">{ev.date}</Typography>
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block">
                        {ev.product_name} · {ev.message}
                      </Typography>
                    </Box>
                  ))}
                </Stack>
              </Box>
            )}

            {/* Friendly Kakao-style 1:1 Chat Entry Card */}
            <Box
              className="bj-portal-chat-home-card"
              onClick={() => setTab("chat")}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => {
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  setTab("chat");
                }
              }}
            >
              <Stack direction="row" spacing={1.25} alignItems="center" justifyContent="space-between">
                <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                  <Box sx={{ position: "relative", flexShrink: 0 }}>
                    <Avatar
                      src={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : undefined}
                      alt={agent?.display_name || "설계사"}
                      sx={{ width: 44, height: 44, bgcolor: themeColor, fontWeight: 900, border: "2px solid #ffffff" }}
                    >
                      {(agent?.display_name || "보").slice(0, 1)}
                    </Avatar>
                    <Box
                      sx={{
                        position: "absolute",
                        right: -1,
                        bottom: -1,
                        width: 12,
                        height: 12,
                        borderRadius: "50%",
                        bgcolor: "#22c55e",
                        border: "2px solid #fff",
                      }}
                    />
                  </Box>
                  <Box sx={{ minWidth: 0 }}>
                    <Stack direction="row" spacing={0.75} alignItems="center">
                      <Typography variant="subtitle2" fontWeight={900} sx={{ color: "#191919" }} noWrap>
                        {agent?.display_name} 설계사님과 1:1 채팅
                      </Typography>
                      {chatUnread > 0 && (
                        <Chip
                          size="small"
                          color="error"
                          label={`새 메시지 ${chatUnread}`}
                          sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }}
                        />
                      )}
                    </Stack>
                    <Typography variant="caption" sx={{ color: "#475569", mt: 0.2 }} noWrap display="block">
                      {dashboard.chat?.last_message_preview
                        ? `${dashboard.chat.last_message_sender === "CUSTOMER" ? "나: " : ""}${dashboard.chat.last_message_preview}`
                        : "카톡처럼 편하게 대화하고 사진·파일도 바로 보내세요"}
                    </Typography>
                  </Box>
                </Stack>
                <Button
                  size="small"
                  variant="contained"
                  sx={{
                    bgcolor: "#fee500",
                    color: "#191919",
                    fontWeight: 900,
                    borderRadius: 2.5,
                    boxShadow: "none",
                    flexShrink: 0,
                    "&:hover": { bgcolor: "#facc15", boxShadow: "none" },
                  }}
                >
                  대화하기
                </Button>
              </Stack>
            </Box>

            <PortalInstallCard
              agentName={agent?.display_name}
              appShortName={agent?.app_short_name || ""}
              agentAvatarUrl={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
              themeColor={themeColor}
              storageKey={previewMode ? "bj-install-preview" : `bj-install-c-${token}`}
              onOpenInstall={() => setInstallSignal((n) => n + 1)}
            />

            {dashboard.pension_intake_enabled === true && !previewMode && (
              <Box
                className="bj-portal-card"
                onClick={() => setPensionDialogOpen(true)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPensionDialogOpen(true);
                  }
                }}
                sx={{
                  cursor: "pointer",
                  border: "1.5px solid #93c5fd",
                  background: "linear-gradient(135deg, #eff6ff 0%, #f0fdf4 100%)",
                }}
              >
                <Stack direction="row" spacing={1.25} alignItems="center" justifyContent="space-between">
                  <Stack direction="row" spacing={1.25} alignItems="center" sx={{ minWidth: 0, flex: 1 }}>
                    <Box
                      sx={{
                        width: 42,
                        height: 42,
                        borderRadius: 2.5,
                        bgcolor: themeColor,
                        color: "#fff",
                        display: "grid",
                        placeItems: "center",
                        flexShrink: 0,
                      }}
                    >
                      <SavingsRoundedIcon fontSize="small" />
                    </Box>
                    <Box sx={{ minWidth: 0 }}>
                      <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                        <Typography variant="subtitle2" fontWeight={900} sx={{ color: "#0f172a" }}>
                          1분 은퇴·연금 자료 보내기
                        </Typography>
                        {(dashboard.pension_intakes || []).length > 0 && (
                          <Chip
                            size="small"
                            color="primary"
                            label={`최근 제출 ${dashboard.pension_intakes.length}건`}
                            sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }}
                          />
                        )}
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.2 }}>
                        국민·퇴직·개인연금 캡처나 엑셀/PDF를 올리면 통합 브리핑을 준비해 드려요
                      </Typography>
                    </Box>
                  </Stack>
                  <Button
                    size="small"
                    variant="contained"
                    sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800, flexShrink: 0, boxShadow: "none" }}
                  >
                    보내기
                  </Button>
                </Stack>
              </Box>
            )}

            <Box className="bj-portal-card">
              <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                <Typography variant="subtitle2" fontWeight={800}>최근 제안서</Typography>
                <Button size="small" onClick={() => setTab("proposals")}>전체 보기</Button>
              </Stack>
              {(dashboard.proposals || []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">아직 공유된 제안서가 없습니다.</Typography>
              ) : (
                <Stack spacing={1}>
                  {dashboard.proposals.slice(0, 2).map((prop) => (
                    <Paper
                      key={prop.id}
                      variant="outlined"
                      sx={{ p: 1.5, borderRadius: 2.5, cursor: "pointer" }}
                      onClick={() => handleOpenProposal(prop)}
                    >
                      <Typography variant="body2" fontWeight={800}>{prop.title}</Typography>
                      <Typography variant="caption" color="text.secondary">{prop.summary || "눌러서 맞춤 제안서 확인하기"}</Typography>
                    </Paper>
                  ))}
                </Stack>
              )}
            </Box>

            {(() => {
              const walletContracts = dashboard.wallet?.contracts || [];
              const newCount = walletContracts.filter((item) => item.origin === "NEW").length;
              const existingCount = walletContracts.length - newCount;
              const docCount = dashboard.wallet?.documents?.length || 0;
              const propCount = dashboard.proposals?.length || 0;
              if (walletContracts.length === 0) {
                return (
                  <Box className="bj-portal-card">
                    <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.75}>
                      <Typography variant="subtitle2" fontWeight={800}>내 보험 지갑 · 문서 보관함</Typography>
                      <Button size="small" onClick={() => setTab("wallet")}>지갑 열기</Button>
                    </Stack>
                    <Typography variant="body2" color="text.secondary" sx={{ mb: 1.25, lineHeight: 1.5 }}>
                      {docCount > 0 || propCount > 0
                        ? `공유된 제안서 ${propCount}건 · 문서 ${docCount}건을 보관 중입니다. 기존 보험 내역도 담당 설계사에게 한 번에 정리받을 수 있어요.`
                        : "가입하신 보험 증권을 올리거나 정리 요청하시면, 담당 설계사가 한눈에 보실 수 있게 지갑을 채워드립니다."}
                    </Typography>
                    <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={() =>
                          openChatWithPrefill("안녕하세요! 제가 가입한 보험을 내 보험 지갑에 정리해 주실 수 있을까요?")
                        }
                        sx={{ bgcolor: themeColor, borderRadius: 2, fontWeight: 800, boxShadow: "none" }}
                      >
                        보유 보험 정리 요청
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        onClick={jumpToSelfPolicyUpload}
                        sx={{ borderRadius: 2, fontWeight: 700 }}
                      >
                        증권 사진 올리기
                      </Button>
                    </Stack>
                  </Box>
                );
              }
              return (
                <Box className="bj-portal-card">
                  <Stack direction="row" justifyContent="space-between" alignItems="center" mb={1}>
                    <Typography variant="subtitle2" fontWeight={800}>내 보험 요약</Typography>
                    <Button size="small" onClick={() => setTab("wallet")}>지갑 열기</Button>
                  </Stack>
                  <Typography variant="body2" fontWeight={800} color="primary.main">
                    보유 계약 {walletContracts.length}건 · 월 {formatWon(dashboard.wallet?.monthly_premium_total)}
                  </Typography>
                  <Typography variant="caption" color="text.secondary" display="block">
                    {newCount > 0 && existingCount > 0
                      ? `담당 설계사 가입 ${newCount}건 · 기존 보험 ${existingCount}건 · 공개 문서 ${docCount}건`
                      : `공개 문서 ${docCount}건 보관 중`}
                  </Typography>
                </Box>
              );
            })()}
          </>
        )}

        {/* TAB: 1:1 CHAT */}
        {tab === "chat" && (
          <Box sx={{ flex: 1, minHeight: 0, minWidth: 0, width: "100%", display: "flex", flexDirection: "column" }}>
            <PortalChatView
              mode="customer"
              roomKey={`customer-${token}`}
              peerName={`${agent?.display_name || "담당"} 설계사`}
              peerSublabel={`${agent?.affiliation || "내 보험비서"} · 사진·파일 가능`}
              peerAvatarUrl={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
              themeColor={themeColor}
              fetchMessages={fetchCustomerChatMessages}
              sendMessage={sendCustomerChatMessage}
              editMessage={editCustomerChatMessage}
              deleteMessage={deleteCustomerChatMessage}
              onActivity={() => setChatUnread(0)}
              quickReplies={CUSTOMER_CHAT_QUICK_REPLIES}
              prefillDraft={chatPrefill}
              onPrefillConsumed={() => setChatPrefill("")}
              height="100%"
              minHeight="0px"
              edgeToEdge
              headerActions={
                agent?.phone ? (
                  <IconButton
                    size="small"
                    component="a"
                    href={`tel:${agent.phone}`}
                    aria-label="설계사에게 전화하기"
                    sx={{ bgcolor: "#f1f5f9", color: themeColor }}
                  >
                    <CallRoundedIcon fontSize="small" />
                  </IconButton>
                ) : null
              }
            />
          </Box>
        )}

        {/* TAB: PROPOSALS */}
        {tab === "proposals" && (
          <Box className="bj-portal-card">
            <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.25 }}>
              전달받은 맞춤 제안서
            </Typography>
            {(dashboard.proposals || []).length === 0 ? (
              <Alert severity="info">설계사가 연결한 제안서가 아직 없습니다.</Alert>
            ) : (
              <Stack spacing={1.25}>
                {dashboard.proposals.map((prop) => (
                  <Paper key={prop.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                    <Typography variant="subtitle2" fontWeight={800}>{prop.title}</Typography>
                    {prop.summary && (
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.4 }}>
                        {prop.summary}
                      </Typography>
                    )}
                    <Stack direction="row" spacing={1} mt={1.25}>
                      <Button
                        size="small"
                        variant="contained"
                        onClick={() => handleOpenProposal(prop)}
                        sx={{ bgcolor: themeColor, borderRadius: 2 }}
                      >
                        제안서 열기 ({prop.page_count || 0}p)
                      </Button>
                    </Stack>
                  </Paper>
                ))}
              </Stack>
            )}
          </Box>
        )}

        {/* TAB: CLAIMS */}
        {tab === "claim" && (
          <>
            <Box component="form" onSubmit={handleSubmitClaim} className="bj-portal-card">
              <Typography variant="subtitle1" fontWeight={800}>
                모바일 보험금 청구 접수
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.5 }}>
                사진만 찍어 올리면 AI가 누락·흐림 여부를 미리 점검해 드려요.
              </Typography>
              {claimMsg.text && <Alert severity={claimMsg.type || "info"} sx={{ mb: 1.5 }}>{claimMsg.text}</Alert>}

              <Stack spacing={1.5}>
                <TextField
                  select
                  size="small"
                  label="치료 유형"
                  value={visitType}
                  onChange={(e) => {
                    setVisitType(e.target.value);
                    setPrecheck(null);
                  }}
                >
                  <MenuItem value="OUTPATIENT">통원 치료 (실손·정액)</MenuItem>
                  <MenuItem value="INPATIENT">입원 치료</MenuItem>
                  <MenuItem value="SURGERY">수술·시술 (용종 제거 등)</MenuItem>
                  <MenuItem value="DENTAL">치아 치료</MenuItem>
                  <MenuItem value="PET">반려동물 (펫보험)</MenuItem>
                </TextField>

                {/* 1. Read-only required document guide */}
                <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#f8fafc", border: "1px solid #e2e8f0" }}>
                  <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 1, color: "#0f172a" }}>
                    필요 서류 안내
                  </Typography>
                  <Stack spacing={0.85}>
                    {[...checklist.required.map((r) => ({ ...r, req: true })), ...checklist.optional.map((o) => ({ ...o, req: false }))].map((item) => {
                      const detected = Boolean(precheck?.detected_kinds?.includes(item.kind));
                      return (
                        <Stack key={item.kind} direction="row" spacing={0.75} alignItems="flex-start">
                          <Chip
                            size="small"
                            label={item.req ? "필수" : "선택"}
                            color={item.req ? "primary" : "default"}
                            variant={item.req ? "filled" : "outlined"}
                            sx={{ height: 20, fontSize: 10.5, fontWeight: 800, mt: 0.15, flexShrink: 0 }}
                          />
                          <Box sx={{ minWidth: 0, flex: 1 }}>
                            <Stack direction="row" spacing={0.75} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Typography variant="body2" fontWeight={700}>
                                {item.label}
                              </Typography>
                              {detected && (
                                <Chip
                                  size="small"
                                  color="success"
                                  icon={<CheckCircleRoundedIcon sx={{ fontSize: "14px !important" }} />}
                                  label="확인됨"
                                  sx={{ height: 19, fontSize: 10.5, fontWeight: 800 }}
                                />
                              )}
                            </Stack>
                            <Typography variant="caption" color="text.secondary" display="block">
                              {item.hint}
                            </Typography>
                          </Box>
                        </Stack>
                      );
                    })}
                  </Stack>
                </Box>

                {/* 2. Unified bulk upload actions */}
                <Box sx={{ p: 1.5, borderRadius: 2.5, bgcolor: "#fff", border: "1.5px dashed #94a3b8" }}>
                  <Typography variant="body2" fontWeight={800} sx={{ mb: 1 }}>
                    서류 한 번에 올리기
                  </Typography>
                  <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                    <Button
                      fullWidth
                      variant="contained"
                      startIcon={<CameraAltRoundedIcon />}
                      disabled={claimFiles.length >= 20 || submittingClaim}
                      onClick={() => setCameraOpen(true)}
                      sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800, py: 1.15 }}
                    >
                      연속 촬영하기
                    </Button>
                    <Button
                      fullWidth
                      component="label"
                      variant="outlined"
                      startIcon={<CollectionsRoundedIcon />}
                      disabled={claimFiles.length >= 20 || submittingClaim}
                      sx={{ borderRadius: 2.5, fontWeight: 800, py: 1.15 }}
                    >
                      사진·PDF 여러 장 선택
                      <input
                        hidden
                        type="file"
                        accept="image/*,application/pdf"
                        multiple
                        onChange={(e) => {
                          handleAddClaimFiles("AUTO", e.target.files);
                          e.target.value = "";
                        }}
                      />
                    </Button>
                  </Stack>
                  <input
                    ref={fallbackCameraInputRef}
                    hidden
                    type="file"
                    accept="image/*"
                    capture="environment"
                    multiple
                    onChange={(e) => {
                      handleAddClaimFiles("AUTO", e.target.files);
                      e.target.value = "";
                    }}
                  />
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.9 }}>
                    종류별로 나눌 필요 없이 서류를 한 번에 올려주세요 (최대 20장).
                  </Typography>
                </Box>

                {/* 3. Thumbnail preview grid */}
                {claimFiles.length > 0 && (
                  <Box>
                    <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.75 }}>
                      <Typography variant="caption" fontWeight={800} color="text.primary">
                        첨부된 서류 {claimFiles.length}장 / 20장
                      </Typography>
                      <Button size="small" color="inherit" onClick={handleClearClaimFiles} sx={{ fontSize: 12 }}>
                        전체 삭제
                      </Button>
                    </Stack>
                    <Box
                      sx={{
                        display: "grid",
                        gridTemplateColumns: "repeat(3, minmax(0, 1fr))",
                        gap: 1,
                        mb: 1.25,
                      }}
                    >
                      {claimFiles.map((entry, idx) => (
                        <Box
                          key={entry.id}
                          sx={{
                            position: "relative",
                            aspectRatio: "1 / 1",
                            borderRadius: 2,
                            overflow: "hidden",
                            border: "1px solid #cbd5e1",
                            bgcolor: "#f1f5f9",
                          }}
                        >
                          {entry.previewUrl ? (
                            <img
                              src={entry.previewUrl}
                              alt={entry.file.name}
                              style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                            />
                          ) : (
                            <Stack
                              alignItems="center"
                              justifyContent="center"
                              spacing={0.5}
                              sx={{ width: "100%", height: "100%", p: 1, textAlign: "center" }}
                            >
                              <PictureAsPdfRoundedIcon color="error" />
                              <Typography variant="caption" noWrap sx={{ width: "100%", fontSize: 10.5, fontWeight: 700 }}>
                                {entry.file.name}
                              </Typography>
                            </Stack>
                          )}
                          <Box
                            sx={{
                              position: "absolute",
                              left: 4,
                              bottom: 4,
                              px: 0.6,
                              borderRadius: 1,
                              bgcolor: "rgba(15,23,42,0.72)",
                              color: "#fff",
                              fontSize: 10.5,
                              fontWeight: 800,
                              lineHeight: 1.5,
                            }}
                          >
                            {idx + 1}
                          </Box>
                          <IconButton
                            size="small"
                            aria-label={`${entry.file.name} 삭제`}
                            onClick={() => handleRemoveClaimFile(entry.id)}
                            sx={{
                              position: "absolute",
                              top: 4,
                              right: 4,
                              p: 0.3,
                              bgcolor: "rgba(15,23,42,0.72)",
                              color: "#fff",
                              "&:hover": { bgcolor: "error.main" },
                            }}
                          >
                            <CloseRoundedIcon sx={{ fontSize: 14 }} />
                          </IconButton>
                        </Box>
                      ))}
                    </Box>
                    <Button
                      size="small"
                      variant="outlined"
                      startIcon={<AutoAwesomeRoundedIcon />}
                      onClick={handleRunPrecheck}
                      disabled={prechecking}
                    >
                      {prechecking ? "AI 서류 사전 검수 중..." : "AI 서류 사전 검수하기"}
                    </Button>
                  </Box>
                )}

                {precheck && (
                  <Alert severity={precheck.ok ? "success" : "warning"}>
                    <Typography variant="body2" fontWeight={800}>{precheck.summary}</Typography>
                    {(precheck.warnings || []).map((w, i) => (
                      <Typography key={i} variant="caption" display="block">• {w}</Typography>
                    ))}
                  </Alert>
                )}

                <Stack direction="row" spacing={1}>
                  <TextField select size="small" label="사고 구분" value={accidentType} onChange={(e) => setAccidentType(e.target.value)} sx={{ width: 130 }}>
                    <MenuItem value="질병">질병</MenuItem>
                    <MenuItem value="상해">상해</MenuItem>
                    <MenuItem value="교통사고">교통사고</MenuItem>
                    <MenuItem value="배상">배상</MenuItem>
                  </TextField>
                  <TextField
                    size="small"
                    type="date"
                    label="진료·사고일"
                    fullWidth
                    InputLabelProps={{ shrink: true }}
                    value={accidentDate}
                    onChange={(e) => setAccidentDate(e.target.value)}
                  />
                </Stack>
                <TextField size="small" label="병원명" value={hospitalName} onChange={(e) => setHospitalName(e.target.value)} placeholder="예: 서울대학교병원" />
                <TextField size="small" label="진단명 / 증상 메모" multiline minRows={2} value={diagnosisSummary} onChange={(e) => setDiagnosisSummary(e.target.value)} />

                <Stack direction="row" spacing={1}>
                  <TextField size="small" label="은행명 (선택)" value={bankName} onChange={(e) => setBankName(e.target.value)} sx={{ width: 130 }} />
                  <TextField size="small" label="계좌번호 (선택·암호화 저장)" fullWidth value={bankAccount} onChange={(e) => setBankAccount(e.target.value)} />
                </Stack>
                <TextField size="small" label="예금주" value={accountHolder} onChange={(e) => setAccountHolder(e.target.value)} />

                <SignaturePad label="청구인 전자서명 (손가락으로 서명)" value={signature} onChange={setSignature} disabled={submittingClaim} />

                <FormControlLabel
                  control={<Checkbox checked={claimConsent} onChange={(e) => setClaimConsent(e.target.checked)} />}
                  label={
                    <Typography variant="caption" color="text.secondary">
                      [필수] 민감 의료·청구 서류를 담당 설계사에게 암호화 전송하는 것에 동의합니다.
                    </Typography>
                  }
                />

                <Button
                  type="submit"
                  variant="contained"
                  size="large"
                  disabled={submittingClaim}
                  sx={{ bgcolor: themeColor, borderRadius: 3, fontWeight: 800, py: 1.25 }}
                >
                  {submittingClaim ? "안전하게 전송 중..." : "보험금 청구 서류 제출하기"}
                </Button>
              </Stack>
            </Box>

            <Box className="bj-portal-card">
              <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1.25 }}>
                내 청구 진행 현황
              </Typography>
              {(dashboard.claims || []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">접수된 모바일 청구가 없습니다.</Typography>
              ) : (
                <Stack spacing={1.25}>
                  {dashboard.claims.map((sub) => (
                    <Paper key={sub.id} variant="outlined" sx={{ p: 1.5, borderRadius: 3 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center">
                        <Typography variant="subtitle2" fontWeight={800}>
                          {sub.visit_type_label} · {sub.hospital_name || "병원 미입력"}
                        </Typography>
                        <Chip
                          size="small"
                          color={sub.status === "PAID" ? "success" : sub.status === "SUPPLEMENT_REQUIRED" ? "warning" : "primary"}
                          label={sub.status_label}
                        />
                      </Stack>
                      <Typography variant="caption" color="text.secondary" display="block">
                        접수일 {new Date(sub.created_at).toLocaleDateString("ko-KR")} · 첨부 {sub.files?.length || 0}건
                      </Typography>
                      <div className="bj-portal-tracker">
                        {TRACKER_STEPS.map((step) => (
                          <div key={step.key} className={`bj-portal-tracker-step ${trackerStepClass(sub.status, step.key)}`}>
                            {step.label}
                          </div>
                        ))}
                      </div>
                      {sub.status_note && (
                        <Alert severity={sub.status === "SUPPLEMENT_REQUIRED" ? "warning" : "info"} sx={{ mt: 1, py: 0.25 }}>
                          <Typography variant="caption">{sub.status_note}</Typography>
                        </Alert>
                      )}
                      {sub.show_referral_prompt && (
                        <Button size="small" variant="outlined" color="warning" startIcon={<ShareRoundedIcon />} onClick={handleShareReferral} sx={{ mt: 1 }}>
                          도움되셨다면 지인에게 소개하기
                        </Button>
                      )}
                    </Paper>
                  ))}
                </Stack>
              )}
            </Box>
          </>
        )}

        {/* TAB: WALLET */}
        {tab === "wallet" && (() => {
          const walletContracts = dashboard.wallet?.contracts || [];
          const hasContracts = walletContracts.length > 0;
          const newCount = walletContracts.filter((item) => item.origin === "NEW").length;
          const existingCount = walletContracts.length - newCount;
          const docVaultCard = (
            <Box className="bj-portal-card">
              <Typography variant="subtitle1" fontWeight={800} sx={{ mb: 1 }}>보장분석·증권 문서함</Typography>
              {(dashboard.wallet?.documents || []).length === 0 ? (
                <Typography variant="body2" color="text.secondary">담당 설계사가 공개한 문서가 아직 없습니다.</Typography>
              ) : (
                <Stack spacing={1}>
                  {dashboard.wallet.documents.map((doc) => (
                    <Paper key={doc.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2.5 }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                        <Box sx={{ minWidth: 0 }}>
                          <Typography variant="body2" fontWeight={800} noWrap>{doc.title}</Typography>
                          <Typography variant="caption" color="text.secondary">{doc.original_filename}</Typography>
                        </Box>
                        <Button
                          size="small"
                          variant="outlined"
                          component="a"
                          href={customerPortalDocumentUrl(token, doc.id)}
                          target="_blank"
                          rel="noopener noreferrer"
                          sx={{ flexShrink: 0 }}
                        >
                          열기
                        </Button>
                      </Stack>
                    </Paper>
                  ))}
                </Stack>
              )}
            </Box>
          );
          return (
          <>
            {!hasContracts && docVaultCard}

            {hasContracts ? (
              <Box className="bj-portal-card">
                <Typography variant="subtitle1" fontWeight={800}>내 보험 지갑</Typography>
                <Typography variant="h6" fontWeight={900} color="primary.main" sx={{ mt: 0.5 }}>
                  월 합계 {formatWon(dashboard.wallet?.monthly_premium_total)} ({walletContracts.length}건)
                </Typography>
                {newCount > 0 && existingCount > 0 && (
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.25 }}>
                    담당 설계사 가입 {newCount}건 · 기존 보험 {existingCount}건
                  </Typography>
                )}
                <Stack spacing={1} sx={{ mt: newCount > 0 && existingCount > 0 ? 0 : 1.25 }}>
                  {walletContracts.map((ct) => {
                    const isNew = ct.origin === "NEW";
                    return (
                      <Paper key={ct.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2.5, borderColor: isNew ? themeColor : undefined }}>
                        <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={0.75} flexWrap="wrap" useFlexGap>
                          <Stack direction="row" spacing={0.6} alignItems="center" flexWrap="wrap" useFlexGap>
                            <Typography variant="caption" fontWeight={800} color="primary.main">{ct.insurer}</Typography>
                            <Chip
                              size="small"
                              label={ct.origin_label || (isNew ? "담당 설계사 가입" : "기존 보험")}
                              color={isNew ? "primary" : "default"}
                              variant={isNew ? "filled" : "outlined"}
                              sx={{ height: 20, fontSize: 10.5, fontWeight: 800 }}
                            />
                          </Stack>
                          <Chip size="small" label={ct.status_label || ct.status || "유지"} sx={{ height: 20, fontWeight: 700 }} />
                        </Stack>
                        <Typography variant="body2" fontWeight={800} sx={{ mt: 0.4 }}>{ct.product_name}</Typography>
                        <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.2 }}>
                          {formatWalletPremium(ct)}
                          {ct.payment_period ? ` · ${ct.payment_period}` : ""}
                          {ct.establishment_date ? ` · 가입일 ${ct.establishment_date}` : ""}
                        </Typography>
                      </Paper>
                    );
                  })}
                </Stack>
              </Box>
            ) : (
              <Box className="bj-portal-card" sx={{ border: `1.5px dashed ${themeColor}`, bgcolor: "#f8fbff" }}>
                <Typography variant="subtitle1" fontWeight={900}>내 보험 한눈에 정리받기</Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5, mb: 1.5, lineHeight: 1.55 }}>
                  아직 지갑에 등록된 계약이 없습니다. 담당 설계사가 보장분석을 진행하면 자동으로 채워지며, 지금 바로 증권 사진이나 정리 요청을 보내주셔도 됩니다.
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button
                    fullWidth
                    variant="contained"
                    onClick={() =>
                      openChatWithPrefill("안녕하세요! 제가 가입한 보험을 내 보험 지갑에 정리해 주실 수 있을까요?")
                    }
                    sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800, boxShadow: "none" }}
                  >
                    채팅으로 정리 요청하기
                  </Button>
                  <Button
                    fullWidth
                    variant="outlined"
                    onClick={jumpToSelfPolicyUpload}
                    sx={{ borderRadius: 2.5, fontWeight: 800 }}
                  >
                    내 증권 사진 올리기
                  </Button>
                </Stack>
                {(dashboard.proposals || []).length > 0 && (
                  <Button
                    size="small"
                    sx={{ mt: 1.25, fontWeight: 700 }}
                    onClick={() => setTab("proposals")}
                  >
                    공유된 제안서 {dashboard.proposals.length}건 먼저 보기 →
                  </Button>
                )}
              </Box>
            )}

            {hasContracts && docVaultCard}

            <Box ref={familyUploadRef} component="form" onSubmit={handleFamilyUpload} className="bj-portal-card">
              <Typography variant="subtitle1" fontWeight={800}>
                {hasContracts ? "+ 우리 가족 보험 증권도 같이 정리받기" : "+ 내 보험 · 가족 증권 올리고 정리받기"}
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.25 }}>
                배우자·자녀·부모님 증권 사진이나 PDF를 올리면 설계사 문서함에 자동 저장됩니다.
              </Typography>
              {familyMsg && <Alert severity="success" sx={{ mb: 1 }}>{familyMsg}</Alert>}
              <Stack spacing={1.25}>
                <Stack direction="row" spacing={1}>
                  <TextField select size="small" label="관계" value={familyRel} onChange={(e) => setFamilyRel(e.target.value)} sx={{ width: 120 }}>
                    <MenuItem value="배우자">배우자</MenuItem>
                    <MenuItem value="자녀">자녀</MenuItem>
                    <MenuItem value="부모님">부모님</MenuItem>
                    <MenuItem value="형제자매">형제자매</MenuItem>
                    <MenuItem value="본인">본인 추가</MenuItem>
                  </TextField>
                  <TextField size="small" label="가족 이름 (선택)" fullWidth value={familyName} onChange={(e) => setFamilyName(e.target.value)} />
                </Stack>
                <TextField size="small" label="요청 메모 (선택)" value={familyMemo} onChange={(e) => setFamilyMemo(e.target.value)} placeholder="예: 실손 중복 여부 같이 봐주세요" />
                <Button component="label" variant="outlined" startIcon={<UploadFileRoundedIcon />}>
                  {familyFile ? familyFile.name : "증권 PDF / 사진 선택"}
                  <input hidden type="file" accept="image/jpeg,image/png,application/pdf" onChange={(e) => setFamilyFile(e.target.files?.[0] || null)} />
                </Button>
                <Button type="submit" variant="contained" disabled={uploadingFamily || !familyFile} sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800 }}>
                  {uploadingFamily ? "업로드 중..." : "가족 증권 안전 전송"}
                </Button>
              </Stack>
            </Box>

            <Box className="bj-portal-card">
              <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
                <Box sx={{ minWidth: 0 }}>
                  <Stack direction="row" spacing={0.75} alignItems="center" mb={0.25}>
                    <VerifiedUserRoundedIcon
                      fontSize="small"
                      color={dashboard.consent?.is_completed ? "success" : "primary"}
                    />
                    <Typography variant="subtitle2" fontWeight={800}>
                      개인·민감정보 보험업무 활용 동의
                    </Typography>
                  </Stack>
                  <Typography variant="caption" color="text.secondary">
                    {dashboard.consent?.is_completed
                      ? `동의 완료 (${String(dashboard.consent.consented_at || "").slice(0, 10)}) · ${dashboard.consent.signer_name}`
                      : "보조개 저장 정보의 보험업무 한정 활용 전자동의가 필요합니다."}
                  </Typography>
                </Box>
                <Button
                  size="small"
                  variant={dashboard.consent?.is_completed ? "outlined" : "contained"}
                  color={dashboard.consent?.is_completed ? "success" : "primary"}
                  onClick={() => setConsentDialogMode("default")}
                  sx={{ flexShrink: 0, fontWeight: 800, borderRadius: 2 }}
                >
                  {dashboard.consent?.is_completed ? "동의 증빙 보기" : "전자동의 진행"}
                </Button>
              </Stack>
              {dashboard.consent?.is_completed && (
                <Box sx={{ mt: 1, pt: 1, borderTop: "1px dashed #e2e8f0", display: "flex", justifyContent: "flex-end" }}>
                  <Button
                    size="small"
                    color="inherit"
                    onClick={() => setConsentDialogMode("revoke")}
                    sx={{ color: "text.secondary", fontSize: 12, fontWeight: 600, py: 0.25 }}
                  >
                    동의 변경 · 철회
                  </Button>
                </Box>
              )}
            </Box>
          </>
          );
        })()}

        {/* TAB: CARE & BOOKING */}
        {tab === "care" && (
          <>
            <Box component="form" onSubmit={handleCoverageCheck} className="bj-portal-card">
              <Stack direction="row" spacing={0.75} alignItems="center" mb={0.5}>
                <AutoAwesomeRoundedIcon color="primary" fontSize="small" />
                <Typography variant="subtitle1" fontWeight={800}>
                  &ldquo;나도 보험금 받을 수 있을까?&rdquo; 간편 확인
                </Typography>
              </Stack>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mb: 1.25 }}>
                병원 다녀오신 내용을 적으시면 보유 계약 기준으로 참고 안내를 드립니다.
              </Typography>
              {covMsg && <Alert severity="info" sx={{ mb: 1 }}>{covMsg}</Alert>}
              <Stack spacing={1}>
                <TextField
                  size="small"
                  fullWidth
                  multiline
                  minRows={2}
                  value={covQuestion}
                  onChange={(e) => setCovQuestion(e.target.value)}
                  placeholder="예: 어제 내시경으로 용종 2개 떼어냈는데 청구 가능할까요?"
                />
                <Button type="submit" variant="contained" disabled={covBusy || covQuestion.trim().length < 2} sx={{ bgcolor: themeColor, borderRadius: 2.5, fontWeight: 800 }}>
                  {covBusy ? "확인 중..." : "보장 참고 안내 받기"}
                </Button>
              </Stack>

              {(dashboard.coverage_checks || []).length > 0 && (
                <Stack spacing={1.25} sx={{ mt: 2 }}>
                  {dashboard.coverage_checks.map((chk) => (
                    <Paper key={chk.id} variant="outlined" sx={{ p: 1.25, borderRadius: 2.5, bgcolor: "#f8fafc" }}>
                      <Stack direction="row" justifyContent="space-between" alignItems="center" mb={0.5}>
                        <Chip size="small" color={chk.likelihood_label === "LIKELY" ? "success" : "primary"} label={chk.likelihood_text} />
                        <Typography variant="caption" color="text.secondary">{new Date(chk.created_at).toLocaleDateString("ko-KR")}</Typography>
                      </Stack>
                      <Typography variant="body2" fontWeight={800}>Q. {chk.question}</Typography>
                      <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, whiteSpace: "pre-line", lineHeight: 1.5 }}>
                        {chk.ai_answer}
                      </Typography>
                      {chk.agent_reply ? (
                        <Alert severity="success" sx={{ mt: 1 }}>
                          <Typography variant="caption" fontWeight={800} display="block">담당 설계사 답변</Typography>
                          <Typography variant="caption">{chk.agent_reply}</Typography>
                        </Alert>
                      ) : chk.agent_review_requested ? (
                        <Chip size="small" color="info" variant="outlined" label="설계사 직접 확인 대기 중" sx={{ mt: 1 }} />
                      ) : (
                        <Button size="small" sx={{ mt: 0.75 }} onClick={() => handleRequestCovReview(chk.id)}>
                          담당 설계사에게 직접 확인 요청하기
                        </Button>
                      )}
                    </Paper>
                  ))}
                </Stack>
              )}
            </Box>

            <Box className="bj-portal-golden-card">
              <Typography variant="subtitle2" fontWeight={900}>
                지인에게 {agent?.display_name} 설계사 소개하기
              </Typography>
              <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 0.5, mb: 1.25 }}>
                아래 링크로 가족·지인이 상담을 신청하면 추천인으로 자동 기록됩니다.
              </Typography>
              <Button
                fullWidth
                variant="contained"
                color="warning"
                startIcon={<ShareRoundedIcon />}
                onClick={handleShareReferral}
                sx={{ borderRadius: 2.5, fontWeight: 800 }}
              >
                {refCopied ? "내 추천 링크 복사됨!" : "추천 링크 복사 · 공유하기"}
              </Button>
            </Box>

            {agent?.booking_enabled && (
              <PortalBookingPanel
                slug={agent.slug}
                themeColor={themeColor}
                defaultName={dashboard.customer?.name || ""}
                defaultPhone={dashboard.customer?.phone || ""}
                onSubmitBooking={(payload) =>
                  previewMode
                    ? Promise.reject(new Error("미리보기 화면에서는 실제 예약이 접수되지 않습니다."))
                    : customerPortalCreateBooking(token, payload)
                }
                onSuccess={loadDashboard}
              />
            )}
          </>
        )}
      </Box>

      {/* Bottom Tab Navigation */}
      <nav className="bj-portal-bottom-nav" aria-label="고객 포털 메뉴">
        <div className="bj-portal-bottom-nav-inner">
          {[
            { key: "home", label: "홈", icon: <HomeRoundedIcon fontSize="small" /> },
            { key: "chat", label: "채팅", icon: <ChatRoundedIcon fontSize="small" />, badge: chatUnread },
            { key: "proposals", label: "보고서", icon: <DescriptionRoundedIcon fontSize="small" /> },
            { key: "claim", label: "청구", icon: <ReceiptLongRoundedIcon fontSize="small" /> },
            { key: "wallet", label: "내 보험", icon: <AccountBalanceWalletRoundedIcon fontSize="small" /> },
            { key: "care", label: "케어·예약", icon: <AutoAwesomeRoundedIcon fontSize="small" /> },
          ].map((item) => (
            <button
              key={item.key}
              type="button"
              className={`bj-portal-tab-btn ${tab === item.key ? "active" : ""}`}
              onClick={() => setTab(item.key)}
            >
              {item.icon}
              <span>{item.label}</span>
              {item.badge > 0 && (
                <span className="bj-portal-tab-badge">
                  {item.badge > 99 ? "99+" : item.badge}
                </span>
              )}
            </button>
          ))}
        </div>
      </nav>

      {/* Proposal Viewer Modal with Reaction Bar */}
      <Dialog open={Boolean(viewingProposal)} onClose={() => setViewingProposal(null)} fullScreen>
        <DialogTitle sx={{ py: 1, px: 1.5 }}>
          <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={1}>
            <Typography variant="subtitle1" fontWeight={800} noWrap sx={{ flex: 1 }}>
              {viewingProposal?.title}
            </Typography>
            {viewingProposal?.share_uuid && (
              <Button
                size="small"
                variant="outlined"
                onClick={() => setProposalViewMode((m) => (m === "mobile" ? "a4" : "mobile"))}
                sx={{ whiteSpace: "nowrap", fontWeight: 700 }}
              >
                {proposalViewMode === "mobile" ? "원본 A4" : "모바일 카드"}
              </Button>
            )}
            <Button size="small" onClick={() => setViewingProposal(null)}>닫기</Button>
          </Stack>
        </DialogTitle>
        <DialogContent
          dividers
          sx={
            proposalViewMode === "mobile" && viewingProposal?.share_uuid
              ? { bgcolor: "#e8eef6", p: 0, overflow: "hidden", flex: 1 }
              : { bgcolor: "#f1f5f9", p: 1.5 }
          }
        >
          {proposalViewMode === "mobile" && viewingProposal?.share_uuid ? (
            <iframe
              title={viewingProposal.title}
              src={`/s/${viewingProposal.share_uuid}?embed=portal`}
              style={{ width: "100%", height: "100%", border: 0, display: "block" }}
            />
          ) : (viewingProposal?.page_urls || []).length > 0 ? (
            <Stack spacing={1} alignItems="center">
              {viewingProposal.page_urls.map((url, idx) => (
                <img key={url} src={portalAssetUrl(url)} alt={`${viewingProposal.title} ${idx + 1}페이지`} style={{ width: "100%", maxWidth: 680, borderRadius: 6, border: "1px solid #cbd5e1" }} />
              ))}
            </Stack>
          ) : (
            <Alert severity="info">제안서 이미지를 준비 중입니다. 잠시 후 다시 확인해 주세요.</Alert>
          )}
        </DialogContent>
        <DialogActions sx={{ flexDirection: "column", alignItems: "stretch", p: 1.5, gap: 1 }}>
          {reactionSent && <Alert severity="success" sx={{ py: 0 }}>{reactionSent}</Alert>}
          <TextField
            size="small"
            fullWidth
            placeholder="궁금한 점이나 요청 사항 (선택)"
            value={reactionNote}
            onChange={(e) => setReactionNote(e.target.value)}
          />
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            <Button size="small" variant="contained" onClick={() => handleProposalReaction("WANT_CONSULT")} sx={{ bgcolor: themeColor }}>이대로 상담 원해요</Button>
            <Button size="small" variant="outlined" onClick={() => handleProposalReaction("LOWER_PREMIUM")}>보험료 낮춰보고 싶어요</Button>
            <Button size="small" variant="outlined" onClick={() => handleProposalReaction("HAS_QUESTION")}>질문 있어요</Button>
          </Stack>
        </DialogActions>
      </Dialog>

      {/* Emergency SOS Dialog */}
      <Dialog open={sosOpen} onClose={() => setSosOpen(false)} fullWidth maxWidth="xs">
        <DialogTitle fontWeight={900} color="error.main">긴급 사고 대응 SOS</DialogTitle>
        <DialogContent dividers>
          {dashboard.sos?.agent_phone && (
            <Button fullWidth variant="contained" color="error" component="a" href={`tel:${dashboard.sos.agent_phone}`} startIcon={<CallRoundedIcon />} sx={{ mb: 2, fontWeight: 800 }}>
              {dashboard.sos.agent_name} 설계사 직통 연결
            </Button>
          )}
          <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.75 }}>
            보험사 24시간 긴급출동·사고접수
          </Typography>
          <Stack spacing={0.75} sx={{ mb: 2 }}>
            {(dashboard.sos?.contacts || []).slice(0, 8).map((c) => (
              <Button
                key={c.insurer}
                component="a"
                href={`tel:${c.phone}`}
                variant={c.is_my_insurer ? "contained" : "outlined"}
                color={c.is_my_insurer ? "primary" : "inherit"}
                size="small"
                sx={{ justifyContent: "space-between", fontWeight: 700 }}
              >
                <span>{c.is_my_insurer ? "★ " : ""}{c.insurer}</span>
                <span>{c.phone}</span>
              </Button>
            ))}
          </Stack>
          <Typography variant="caption" fontWeight={800} display="block" sx={{ mb: 0.5 }}>
            사고 직후 현장 체크리스트
          </Typography>
          {(dashboard.sos?.checklist || []).map((line, i) => (
            <Typography key={i} variant="caption" color="text.secondary" display="block" sx={{ mb: 0.35 }}>
              {i + 1}. {line}
            </Typography>
          ))}
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSosOpen(false)}>닫기</Button>
        </DialogActions>
      </Dialog>

      <PortalMultiCameraDialog
        open={cameraOpen}
        maxShots={Math.max(0, 20 - claimFiles.length)}
        themeColor={themeColor}
        onClose={() => setCameraOpen(false)}
        onComplete={(files) => {
          handleAddClaimFiles("AUTO", files);
          setCameraOpen(false);
        }}
        onFallbackFilePick={() => {
          setCameraOpen(false);
          window.setTimeout(() => fallbackCameraInputRef.current?.click(), 120);
        }}
      />

      <PortalConsentDialog
        open={Boolean(consentDialogMode)}
        mode={consentDialogMode || "default"}
        token={token}
        customerName={dashboard.customer?.name || ""}
        agentName={agent?.display_name || ""}
        themeColor={themeColor}
        initialConsent={dashboard.consent || null}
        onClose={() => setConsentDialogMode(null)}
        onUpdated={async () => {
          await loadDashboard();
        }}
      />

      {dashboard.pension_intake_enabled === true && !previewMode && (
        <PortalPensionIntakeDialog
          open={pensionDialogOpen}
          token={token}
          customer={dashboard.customer}
          agentName={agent?.display_name || "담당 설계사"}
          themeColor={themeColor}
          onClose={() => setPensionDialogOpen(false)}
          onSubmitted={async () => {
            await loadDashboard();
          }}
        />
      )}

      <PortalInstallPrompt
        agentName={agent?.display_name}
        appShortName={agent?.app_short_name || ""}
        agentAvatarUrl={agent?.avatar_url ? portalAssetUrl(agent.avatar_url) : ""}
        themeColor={themeColor}
        storageKey={previewMode ? "bj-install-preview" : `bj-install-c-${token}`}
        autoOpen={!previewMode && !consentDialogMode && searchParams.get("consent") !== "1"}
        openSignal={installSignal}
        onInstalled={previewMode ? undefined : () => customerPortalMarkPwaInstalled(token).catch(() => {})}
      />
    </Box>
  );
}
