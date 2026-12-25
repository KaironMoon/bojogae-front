import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import AddRoundedIcon from "@mui/icons-material/AddRounded";
import AttachFileRoundedIcon from "@mui/icons-material/AttachFileRounded";
import AutoAwesomeOutlinedIcon from "@mui/icons-material/AutoAwesomeOutlined";
import BoltRoundedIcon from "@mui/icons-material/BoltRounded";
import CloseRoundedIcon from "@mui/icons-material/CloseRounded";
import ChatBubbleOutlineRoundedIcon from "@mui/icons-material/ChatBubbleOutlineRounded";
import CheckRoundedIcon from "@mui/icons-material/CheckRounded";
import ContentCopyRoundedIcon from "@mui/icons-material/ContentCopyRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import DescriptionOutlinedIcon from "@mui/icons-material/DescriptionOutlined";
import DownloadRoundedIcon from "@mui/icons-material/DownloadRounded";
import EditOutlinedIcon from "@mui/icons-material/EditOutlined";
import ForumOutlinedIcon from "@mui/icons-material/ForumOutlined";
import HistoryRoundedIcon from "@mui/icons-material/HistoryRounded";
import InsertDriveFileOutlinedIcon from "@mui/icons-material/InsertDriveFileOutlined";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import PictureAsPdfOutlinedIcon from "@mui/icons-material/PictureAsPdfOutlined";
import SearchRoundedIcon from "@mui/icons-material/SearchRounded";
import SendRoundedIcon from "@mui/icons-material/SendRounded";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import SmartToyOutlinedIcon from "@mui/icons-material/SmartToyOutlined";
import TableChartOutlinedIcon from "@mui/icons-material/TableChartOutlined";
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
  Divider,
  Drawer,
  FormControlLabel,
  IconButton,
  InputAdornment,
  ListItemIcon,
  ListItemText,
  Menu,
  MenuItem,
  Paper,
  Snackbar,
  Stack,
  Switch,
  TextField,
  Tooltip,
  Typography,
  useMediaQuery,
} from "@mui/material";
import { useTheme } from "@mui/material/styles";

import { useAuth } from "@/auth/AuthContext";
import {
  ASSISTANT_DISCLAIMER,
  ASSISTANT_DISCLAIMER_SHORT,
  assistantApi,
  extractAssistantError,
} from "@/services/assistant-service";
import {
  MAX_TALK_COMPOSE_CHARS,
  createTalkComposeHandoff,
  isMobileShareEnvironment,
  launchBojogaeTalk,
  normalizeTalkComposeText,
  shareMessageOnMobile,
  talkComposeError,
} from "@/services/talk-compose";
import BojogaeTalkButton from "@/components/BojogaeTalkButton";
import AssistantMarkdown from "./AssistantMarkdown";
import KakaoSuggestionsPanel from "./KakaoSuggestionsPanel";
import "./assistant.css";

const MAX_MESSAGE_CHARS = 3000;
const MAX_ATTACHMENTS = 2;
const MAX_ATTACHMENT_BYTES = 15 * 1024 * 1024;
const ACCEPTED_FILE_TYPES = ".pdf,image/png,image/jpeg,image/webp";

const STARTER_GROUPS = [
  { key: "recommend", label: "추천 · 시세" },
  { key: "policy", label: "약관 · 청구" },
  { key: "crm", label: "내 업무" },
  { key: "kakao", label: "카톡 · 소재" },
];

const STARTER_CARDS = [
  {
    group: "recommend",
    behavior: "prefill",
    badge: "인기 · 인수/시세",
    badgeBg: "#ECFDF5",
    badgeColor: "#006E43",
    title: "병력·연령 맞춤 보험 추천",
    desc: "나이·성별·수술/병력 조건으로 인수 가능 유형(표준체·3.2.5/3.3.5)과 유리한 보험사·간병인 풀세트를 비교합니다.",
    prompt: "58년생 여성이고 3년 전 어깨 수술 이력이 있는데, 간병인 보험은 어떤 회사로 가입하는 게 유리할지 추천해줘.",
  },
  {
    group: "recommend",
    behavior: "send",
    badge: "실시간 GA 시세",
    badgeBg: "#ECFDF5",
    badgeColor: "#006E43",
    title: "비통치·간병인 실시간 시세",
    desc: "최근 GA 현장 제안서 데이터를 집계해 인기 보험사 순위, 남·여 특약 단가, 최대 보장 한도를 알려줍니다.",
    prompt: "요즘 비급여 암 통합치료(비통치)는 어느 보험사가 많이 설계되고 남·여 월보험료가 어느 정도야?",
  },
  {
    group: "recommend",
    behavior: "prefill",
    badge: "제안서 도우미",
    badgeBg: "#ECFDF5",
    badgeColor: "#006E43",
    title: "담보별 제안서 프롬프트 추천",
    desc: "넣고 싶은 특약 조합을 말하면 보조개 제안서 만들기에서 가장 알맞은 제안서 프롬프트를 골라줍니다.",
    prompt: "간병인 일당에 암진단금이 포함된 제안서는 어떤 제안서에 입력하는 게 좋을까?",
  },
  {
    group: "policy",
    behavior: "prefill",
    badge: "약관 · 상품설명서",
    badgeBg: "#ECFEFF",
    badgeColor: "#0E7490",
    title: "보험사 약관 · 면책 조항 확인",
    desc: "원수사 약관·상품요약서·사전 검증 카드에서 면책·감액·지급제한·별표 기준과 원문 PDF 링크를 확인합니다.",
    prompt: "한화손해보험 시그니처 여성 건강보험 약관이나 상품요약서에서 암 주요치료·면책 조건 확인해줘.",
  },
  {
    group: "policy",
    behavior: "send",
    badge: "약관 비교 · 목차",
    badgeBg: "#ECFEFF",
    badgeColor: "#0E7490",
    title: "보험사 2사 약관 · 특약 목차 비교",
    desc: "2~3개 보험사 약관의 면책·감액·제외 치료를 병렬로 비교하고, 상품별 전체 특약 목차·페이지를 즉시 조회합니다.",
    prompt: "한화 시그니처 여성 건강보험4.0과 DB손해보험 참좋은 건강보험의 암 주요치료 약관(면책·감액·제외치료) 차이를 표로 비교해줘.",
  },
  {
    group: "policy",
    behavior: "prefill",
    badge: "직업코드 · 전산등록",
    badgeBg: "#ECFEFF",
    badgeColor: "#0E7490",
    title: "보험사 직업코드 · 상해급수",
    desc: "삼성화재·라이나생명 등 보험사별 공식 직업코드·상해급수와 고객간편등록 현황을 즉시 조회합니다.",
    prompt: "배달 라이더랑 치위생사 삼성화재·라이나생명 직업코드와 상해급수 알려줘.",
  },
  {
    group: "policy",
    behavior: "send",
    badge: "내 청구 · 팩스",
    badgeBg: "#EFF6FF",
    badgeColor: "#1D4ED8",
    title: "보험금 청구 · 팩스 발송 확인",
    desc: "저장된 보험금 청구서 내역, 임시저장 청구서, 보험사 팩스 발송 성공·실패 결과를 바로 확인합니다.",
    prompt: "최근에 보낸 보험금 청구 팩스 발송 결과와 저장된 청구서·임시저장 내역을 정리해줘.",
  },
  {
    group: "policy",
    behavior: "send",
    badge: "실무 Q&A",
    badgeBg: "#F1F5F9",
    badgeColor: "#334155",
    title: "보험 지식 · 청구 서류 Q&A",
    desc: "실손 세대별 차이, 3대 진단비, 청구 서류·면책 기준을 고객에게 설명하기 쉽게 표로 정리합니다.",
    prompt: "4세대 실손보험과 3세대 실손보험의 자기부담금 및 비급여 차이를 고객에게 설명하기 쉽게 표로 정리해줘.",
  },
  {
    group: "crm",
    behavior: "send",
    badge: "내 CRM",
    badgeBg: "#EFF6FF",
    badgeColor: "#1D4ED8",
    title: "내 고객 · 계약 · 일정 검색",
    desc: "보조개에 등록된 내 고객, 계약 현황, 이번 주 방문·전화 할 일과 고객 문서함을 바로 찾아 요약합니다.",
    prompt: "이번 주 예정된 할 일·방문 일정과 관련 고객을 알려줘.",
  },
  {
    group: "crm",
    behavior: "send",
    badge: "면책 · 상령일 케어",
    badgeBg: "#EFF6FF",
    badgeColor: "#1D4ED8",
    title: "상령일 · 면책 · 감액 도래 고객",
    desc: "향후 30일 내 90일 면책 종료·1~2년 감액 종료·상령일·생일이 다가오는 고객을 찾아 맞춤 안부 멘트를 제안합니다.",
    prompt: "앞으로 30일 내 90일 면책 종료·1~2년 감액 종료·상령일·생일이 다가오는 내 고객을 정리하고 안부 카톡 멘트까지 제안해줘.",
  },
  {
    group: "crm",
    behavior: "send",
    badge: "내 제안서 · 상용구",
    badgeBg: "#EFF6FF",
    badgeColor: "#1D4ED8",
    title: "내 제안서 · 카톡 상용구 찾기",
    desc: "생성한 보고서·제안서 이력과 저장해 둔 카톡 상용구·서명을 즉시 검색합니다.",
    prompt: "내가 최근에 만든 제안서 5건과 저장한 카톡 상용구를 정리해줘.",
  },
  {
    group: "crm",
    behavior: "send",
    badge: "내 세무 · 장부",
    badgeBg: "#EFF6FF",
    badgeColor: "#1D4ED8",
    title: "설계사 세무 · 사업경비 요약",
    desc: "보조개 세무 장부에 등록된 올해 수입, 사업경비 합계, 항목별 지출과 미검토 거래를 요약합니다.",
    prompt: "올해 내 설계사 세무 장부의 수입·사업경비 합계와 미검토 거래를 요약해줘.",
  },
  {
    group: "crm",
    behavior: "send",
    badge: "내 계정 · 정책",
    badgeBg: "#F1F5F9",
    badgeColor: "#334155",
    title: "내 꼬막·구독 · 보조개 정책",
    desc: "보유 꼬막(코인) 잔액, 만료 예정 꼬막, 현재 구독 상태와 보조개 요금제·환불 규정을 확인합니다.",
    prompt: "내 꼬막 잔액이랑 만료 예정 꼬막, 현재 구독 상태를 알려주고 환불 규정도 요약해줘.",
  },
  {
    group: "kakao",
    behavior: "send",
    badge: "고객관리 · 카톡",
    badgeBg: "#F3EEFF",
    badgeColor: "#6B38FB",
    title: "주간문자 10세트 자동 작성",
    desc: "최신 건강 유튜브·지역 날씨·생활 이슈를 반영해 고객에게 바로 보낼 카톡 안부 문구 10세트를 만들어줍니다.",
    prompt: "이번 주 월요일 고객에게 보낼 주간문자 10세트 만들어줘.",
  },
  {
    group: "kakao",
    behavior: "send",
    badge: "건강 이슈 · 소재",
    badgeBg: "#FFF7ED",
    badgeColor: "#C2410C",
    title: "건강 유튜브 · 최신 이슈 찾기",
    desc: "고객 상담·안부 문자 소재로 쓰기 좋은 최신 건강/보험 유튜브 영상과 핵심 포인트를 찾아줍니다.",
    prompt: "최근 화제가 된 중장년층 건강·암 예방 관련 유튜브 영상 3개와 고객 카톡 멘트를 추천해줘.",
  },
  {
    group: "kakao",
    behavior: "prefill",
    badge: "보험사 전산",
    badgeBg: "#F1F5F9",
    badgeColor: "#334155",
    title: "보험사 전산 · ARS · 고객센터",
    desc: "보험사별 고객센터 전화번호, 전산 링크, 자동등록·생보사 ARS 안내를 즉시 확인합니다.",
    prompt: "한화생명과 AIA생명 고객센터 전화번호, 청구 링크, ARS 안내 알려줘.",
  },
];

const QUICK_CHIPS = [
  { label: "약관 면책 확인", text: "[보험사] [상품명]의 [특약명] 면책·감액·지급제한 조건을 약관 기준으로 확인해줘." },
  { label: "약관 2사 비교", text: "[보험사A] [상품A]와 [보험사B] [상품B]의 [특약명] 면책·감액·제외치료를 표로 비교해줘." },
  { label: "약관 특약 목차", text: "[보험사] [상품명] 약관에 [암/수술/간병/치매] 관련 특약이 어떤 것들이 있는지 목차와 페이지 알려줘." },
  { label: "상령일·면책 도래", text: "앞으로 30일 내 90일 면책 종료·1~2년 감액 종료·상령일·생일이 다가오는 내 고객 알려줘." },
  { label: "펫보험 청구 팩스", text: "DB손해보험·KB손해보험·삼성화재 펫보험 청구 팩스번호, 청구 한도, 접수 유의사항을 표로 정리해줘." },
  { label: "문서함 PDF 점검", text: "[고객명] 고객 문서함 PDF의 보장 공백과 약관 리스크를 점검해줘." },
  { label: "직업코드 조회", text: "[직업명]의 삼성화재·라이나생명 직업코드와 상해급수를 알려줘." },
  { label: "병력 맞춤 추천", text: "00년생 여성/남성, [병력/수술 이력] 있는데 [간병인/암/종합] 보험 어느 회사가 유리할지 추천해줘." },
  { label: "비통치·간병인 시세", text: "요즘 비급여 암 통합치료(비통치) 인기 보험사와 남·여 월보험료 시세 알려줘." },
  { label: "고객 문서함", text: "[고객명] 고객 문서함에 저장된 문서가 있는지 확인해줘." },
  { label: "내 전산등록 현황", text: "최근 진행한 보험사 고객간편등록 현황과 결과를 요약해줘." },
  { label: "주간문자 10세트", text: "이번 주 월요일 고객에게 보낼 주간문자 10세트 만들어줘." },
  { label: "내 고객 찾기", text: "내 고객 중에서 " },
  { label: "내 청구·팩스", text: "최근 보험금 청구·팩스 발송 내역과 임시저장 건수를 확인해줘." },
  { label: "내 꼬막·구독", text: "내 꼬막 잔액과 만료 예정 꼬막, 현재 구독 상태를 알려줘." },
];

function formatShortTime(isoStr) {
  if (!isoStr) return "";
  try {
    const dt = new Date(isoStr);
    return dt.toLocaleString("ko-KR", {
      month: "numeric",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return "";
  }
}

function formatFileSize(bytes) {
  const num = Number(bytes || 0);
  if (num < 1024) return `${num}B`;
  if (num < 1024 * 1024) return `${Math.round(num / 1024)}KB`;
  return `${(num / (1024 * 1024)).toFixed(1)}MB`;
}

export default function AssistantPage() {
  const theme = useTheme();
  const { user } = useAuth();
  const isCompact = useMediaQuery(theme.breakpoints.down("md"));
  const isMobileShare = isMobileShareEnvironment();
  const navigate = useNavigate();
  const location = useLocation();
  const appliedPrefillRef = useRef(false);

  const [mode, setMode] = useState("chat");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [starterGroup, setStarterGroup] = useState("recommend");
  const [quickChipsOpen, setQuickChipsOpen] = useState(false);
  const [samplesOpen, setSamplesOpen] = useState(false);
  const [sampleInNewChat, setSampleInNewChat] = useState(false);

  const [quota, setQuota] = useState({
    minute_used: 0,
    minute_limit: 10,
    daily_used: 0,
    daily_limit: 100,
    daily_remaining: 100,
  });
  const [conversations, setConversations] = useState([]);
  const [convSearch, setConvSearch] = useState("");
  const [activeConvId, setActiveConvId] = useState(null);
  const activeConvIdRef = useRef(null);
  const selectSeqRef = useRef(0);
  useEffect(() => {
    activeConvIdRef.current = activeConvId;
  }, [activeConvId]);
  const [activeConv, setActiveConv] = useState(null);
  const [messages, setMessages] = useState([]);

  const [loadingInit, setLoadingInit] = useState(true);
  const [loadingConv, setLoadingConv] = useState(false);
  const [sending, setSending] = useState(false);
  const [streamStatus, setStreamStatus] = useState("");
  const [exportingKey, setExportingKey] = useState("");
  const [schemaError, setSchemaError] = useState("");

  const [draft, setDraft] = useState("");
  const [attachments, setAttachments] = useState([]);
  const [copiedMsgId, setCopiedMsgId] = useState(null);
  const [sendingTalkMsgId, setSendingTalkMsgId] = useState(null);
  const [renameDialog, setRenameDialog] = useState({ open: false, conv: null, title: "" });
  const [deleteDialog, setDeleteDialog] = useState({ open: false, conv: null });
  const [exportMenu, setExportMenu] = useState({ anchorEl: null, messageId: null });
  const [toast, setToast] = useState({ open: false, severity: "info", message: "" });
  const [composerHeight, setComposerHeight] = useState(120);

  const messagesEndRef = useRef(null);
  const composerRef = useRef(null);
  const fileInputRef = useRef(null);
  const pendingScrollDownRef = useRef(false);
  const inputRef = useRef(null);

  const notify = useCallback((severity, message) => {
    setToast({ open: true, severity, message });
  }, []);

  useEffect(() => {
    const el = composerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return undefined;
    const observer = new ResizeObserver((entries) => {
      for (const entry of entries) {
        setComposerHeight(Math.ceil(entry.contentRect.height));
      }
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, [mode]);

  const selectConversation = useCallback(async (convId) => {
    const seq = ++selectSeqRef.current;
    if (!convId) {
      activeConvIdRef.current = null;
      setActiveConvId(null);
      setActiveConv(null);
      setMessages([]);
      setLoadingConv(false);
      return;
    }
    activeConvIdRef.current = convId;
    setActiveConvId(convId);
    setLoadingConv(true);
    try {
      const data = await assistantApi.getConversation(convId);
      if (seq !== selectSeqRef.current) return;
      setActiveConv(data.conversation);
      setMessages(data.messages || []);
      if (data.quota) setQuota(data.quota);
    } catch (err) {
      if (seq !== selectSeqRef.current) return;
      notify("error", extractAssistantError(err, "대화를 불러오지 못했습니다."));
    } finally {
      if (seq === selectSeqRef.current) setLoadingConv(false);
    }
  }, [notify]);

  const loadInitial = useCallback(async () => {
    setLoadingInit(true);
    setSchemaError("");
    try {
      const [cfg, listRes] = await Promise.all([
        assistantApi.getConfig(),
        assistantApi.listConversations(50),
      ]);
      if (listRes.quota) setQuota(listRes.quota);
      else if (cfg.quota) setQuota(cfg.quota);
      const items = listRes.items || [];
      setConversations(items);
      if (items.length > 0) {
        await selectConversation(items[0].id);
      }
    } catch (err) {
      const msg = extractAssistantError(err, "어시스턴트 정보를 불러오지 못했습니다.");
      if (err?.response?.status === 503) {
        setSchemaError(msg);
      } else {
        notify("error", msg);
      }
    } finally {
      setLoadingInit(false);
    }
  }, [notify, selectConversation]);

  useEffect(() => {
    loadInitial();
  }, [loadInitial]);

  useEffect(() => {
    if (loadingInit || appliedPrefillRef.current) return;
    const incomingPrompt = String(location.state?.prefillPrompt || "").trim();
    if (!incomingPrompt) return;
    appliedPrefillRef.current = true;
    const shouldStartNew = Boolean(location.state?.startNewChat);
    const applyPrefill = async () => {
      if (shouldStartNew) {
        await handleNewConversation({ focusInput: false });
      }
      setMode("chat");
      setDraft(incomingPrompt.slice(0, MAX_MESSAGE_CHARS));
      notify("info", "설계 트렌드에서 분석 내용을 불러왔습니다. 전송 버튼을 눌러 멘트를 생성해 보세요.");
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80);
      navigate(location.pathname + location.search, { replace: true, state: null });
    };
    applyPrefill();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loadingInit, location.state]);

  useEffect(() => {
    if (mode !== "chat" || !pendingScrollDownRef.current) return;
    const endEl = messagesEndRef.current;
    if (endEl && typeof endEl.scrollIntoView === "function") {
      endEl.scrollIntoView({ behavior: "smooth", block: "end" });
    }
    if (!sending) {
      pendingScrollDownRef.current = false;
    }
  }, [messages, sending, streamStatus, mode]);

  const handleNewConversation = async ({ focusInput = true } = {}) => {
    try {
      const res = await assistantApi.createConversation();
      const created = res.conversation;
      setConversations((prev) => [created, ...prev]);
      setActiveConvId(created.id);
      setActiveConv(created);
      setMessages([]);
      setAttachments([]);
      setMode("chat");
      setSidebarOpen(false);
      if (focusInput) {
        setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
      }
      return created;
    } catch (err) {
      notify("error", extractAssistantError(err, "새 대화를 만들지 못했습니다."));
      return null;
    }
  };

  const handleFilesSelected = (event) => {
    const picked = Array.from(event.target.files || []);
    event.target.value = "";
    if (!picked.length) return;

    const next = [...attachments];
    for (const file of picked) {
      if (next.length >= MAX_ATTACHMENTS) {
        notify("warning", `파일은 최대 ${MAX_ATTACHMENTS}개까지 첨부할 수 있습니다.`);
        break;
      }
      const lower = String(file.name || "").toLowerCase();
      const isAllowed =
        file.type === "application/pdf" ||
        file.type === "image/png" ||
        file.type === "image/jpeg" ||
        file.type === "image/webp" ||
        /\.(pdf|png|jpe?g|webp)$/.test(lower);
      if (!isAllowed) {
        notify("warning", `지원하지 않는 형식입니다: ${file.name} (PDF, PNG, JPG, WEBP)`);
        continue;
      }
      if (file.size > MAX_ATTACHMENT_BYTES) {
        notify("warning", `파일 크기는 최대 15MB까지 가능합니다: ${file.name}`);
        continue;
      }
      next.push(file);
    }
    setAttachments(next);
  };

  const handleSend = async (overrideText = null, { forceNewConv = false } = {}) => {
    const text = String(overrideText ?? draft).trim();
    if (!text || sending) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      notify("warning", `질문은 최대 ${MAX_MESSAGE_CHARS.toLocaleString()}자까지 입력할 수 있습니다.`);
      return;
    }

    const sendFiles = overrideText === null ? [...attachments] : [];

    let targetConvId = forceNewConv ? null : activeConvId;
    if (!targetConvId) {
      const created = await handleNewConversation({ focusInput: false });
      if (!created) return;
      targetConvId = created.id;
    }

    const optimisticUserMsg = {
      id: `temp-${Date.now()}`,
      conversation_id: targetConvId,
      role: "user",
      content: text,
      metadata: sendFiles.length
        ? {
            attachments: sendFiles.map((f) => ({
              filename: f.name,
              size_bytes: f.size,
              kind: f.type === "application/pdf" || f.name.toLowerCase().endsWith(".pdf") ? "pdf" : "image",
            })),
          }
        : {},
      created_at: new Date().toISOString(),
    };

    if (overrideText === null) {
      setDraft("");
      setAttachments([]);
      setQuickChipsOpen(false);
    }
    pendingScrollDownRef.current = true;
    setMessages((prev) => [...prev, optimisticUserMsg]);
    setSending(true);
    setStreamStatus(sendFiles.length ? "첨부 파일을 분석하고 있습니다…" : "질문을 분석하고 있습니다…");
    setMode("chat");

    try {
      const res = sendFiles.length
        ? await assistantApi.sendMessageWithFiles(targetConvId, text, sendFiles)
        : await assistantApi.sendMessageStream(targetConvId, text, {
            onStatus: (ev) => {
              if (activeConvIdRef.current === targetConvId && ev?.label) {
                setStreamStatus(ev.label);
              }
            },
          });

      if (activeConvIdRef.current === targetConvId) {
        pendingScrollDownRef.current = true;
        setMessages((prev) => [
          ...prev.filter((m) => m.id !== optimisticUserMsg.id),
          res.user_message,
          res.assistant_message,
        ]);
        setActiveConv(res.conversation);
      }
      setConversations((prev) => {
        const rest = prev.filter((c) => c.id !== res.conversation.id);
        return [res.conversation, ...rest];
      });
      if (res.quota) setQuota(res.quota);
    } catch (err) {
      if (activeConvIdRef.current === targetConvId) {
        setMessages((prev) => prev.filter((m) => m.id !== optimisticUserMsg.id));
        if (overrideText === null) {
          setDraft(text);
          if (sendFiles.length) setAttachments(sendFiles);
        }
      }
      notify("error", extractAssistantError(err, "답변 생성 중 오류가 발생했습니다."));
    } finally {
      setSending(false);
      setStreamStatus("");
    }
  };

  const handleStarterCardClick = async (card, { fromSheet = false } = {}) => {
    if (fromSheet) setSamplesOpen(false);
    const shouldStartNew = fromSheet && sampleInNewChat;
    if (card.behavior === "prefill") {
      if (shouldStartNew) {
        await handleNewConversation({ focusInput: false });
      }
      setMode("chat");
      setDraft(card.prompt);
      setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 60);
      return;
    }
    handleSend(card.prompt, { forceNewConv: shouldStartNew });
  };

  const handleCopyText = async (msgId, text, label = "내용") => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedMsgId(msgId);
      notify("success", `${label}을(를) 클립보드에 복사했습니다.`);
      setTimeout(() => setCopiedMsgId((prev) => (prev === msgId ? null : prev)), 1800);
    } catch {
      notify("error", "클립보드 복사에 실패했습니다.");
    }
  };

  const handleSendMessageToTalk = async (msgId, text) => {
    if (sendingTalkMsgId) return;
    const normalized = normalizeTalkComposeText(text);
    if (!normalized.trim()) {
      notify("error", "보낼 문구 내용이 비어 있습니다.");
      return;
    }
    if (!isMobileShare && normalized.length > MAX_TALK_COMPOSE_CHARS) {
      notify("error", `보조개톡에는 최대 ${MAX_TALK_COMPOSE_CHARS.toLocaleString()}자까지 전달할 수 있습니다.`);
      return;
    }
    setSendingTalkMsgId(msgId);
    try {
      if (isMobileShare) {
        const result = await shareMessageOnMobile({ text: normalized });
        if (result.status === "cancelled") {
          return;
        }
        if (result.status === "copied") {
          notify(
            "info",
            "현재 브라우저에서 바로 공유를 지원하지 않아 문구를 클립보드에 복사했습니다. 카카오톡에 붙여넣어 발송해 주세요.",
          );
          return;
        }
        notify("success", "공유 창을 열었습니다. 카카오톡에서 대화방을 선택해 발송해 주세요.");
        return;
      }
      const handoff = await createTalkComposeHandoff({ text: normalized, title: "보조개 AI 답변" });
      launchBojogaeTalk(handoff.launch_url);
      notify("success", "보조개톡으로 문구를 전달했습니다. 앱이 열리지 않으면 설치형 보조개톡을 먼저 설치해 주세요.");
    } catch (err) {
      notify("error", talkComposeError(err));
    } finally {
      setSendingTalkMsgId(null);
    }
  };

  const handleExport = async (format, messageId = null) => {
    if (!activeConvId) return;
    setExportMenu({ anchorEl: null, messageId: null });
    const key = `${format}:${messageId || "all"}`;
    setExportingKey(key);
    try {
      await assistantApi.downloadExport(
        activeConvId,
        format,
        messageId,
        activeConv?.title || "보조개_AI_대화",
      );
      notify("success", `${format.toUpperCase()} 파일을 다운로드했습니다.`);
    } catch (err) {
      notify("error", extractAssistantError(err, "파일 다운로드 중 오류가 발생했습니다."));
    } finally {
      setExportingKey("");
    }
  };

  const handleRenameSubmit = async () => {
    if (!renameDialog.conv) return;
    const nextTitle = renameDialog.title.trim();
    if (!nextTitle) return;
    try {
      const res = await assistantApi.renameConversation(renameDialog.conv.id, nextTitle);
      setConversations((prev) => prev.map((c) => (c.id === res.conversation.id ? res.conversation : c)));
      if (activeConv?.id === res.conversation.id) {
        setActiveConv(res.conversation);
      }
      setRenameDialog({ open: false, conv: null, title: "" });
      notify("success", "대화 제목을 변경했습니다.");
    } catch (err) {
      notify("error", extractAssistantError(err, "제목 변경에 실패했습니다."));
    }
  };

  const handleConfirmDeleteConv = async () => {
    const conv = deleteDialog.conv;
    setDeleteDialog({ open: false, conv: null });
    if (!conv) return;
    try {
      await assistantApi.deleteConversation(conv.id);
      const remaining = conversations.filter((c) => c.id !== conv.id);
      setConversations(remaining);
      if (activeConvId === conv.id) {
        if (remaining.length > 0) {
          await selectConversation(remaining[0].id);
        } else {
          setActiveConvId(null);
          setActiveConv(null);
          setMessages([]);
        }
      }
      notify("success", "대화를 삭제했습니다.");
    } catch (err) {
      notify("error", extractAssistantError(err, "대화 삭제에 실패했습니다."));
    }
  };

  const handleReferenceClick = (ref) => {
    const url = String(ref?.url || "");
    if (!url) return;
    if (url.startsWith("https://") || url.startsWith("http://")) {
      window.open(url, "_blank", "noopener,noreferrer");
      return;
    }
    if (url.startsWith("/")) {
      navigate(url);
    }
  };

  const handleCustomizeKakao = (item) => {
    setMode("chat");
    setDraft(
      `아래 추천 카톡 문구를 내 고객 상황에 맞게 자연스럽게 수정해줘.\n\n[원본 제목: ${item.title}]\n${item.body}\n\n[요청사항: 예) 30대 직장인 고객 / 존댓말 유지 / 너무 길지 않게]`,
    );
    setTimeout(() => inputRef.current?.focus({ preventScroll: true }), 80);
  };

  const filteredConversations = useMemo(() => {
    const q = convSearch.trim().toLowerCase();
    if (!q) return conversations;
    return conversations.filter((c) => String(c.title || "").toLowerCase().includes(q));
  }, [conversations, convSearch]);

  const visibleStarterCards = useMemo(() => {
    if (!isCompact) return STARTER_CARDS;
    const grp = starterGroup === "ALL" ? "recommend" : starterGroup;
    return STARTER_CARDS.filter((card) => card.group === grp);
  }, [isCompact, starterGroup]);

  const lastAssistantMsgId = useMemo(() => {
    for (let i = messages.length - 1; i >= 0; i -= 1) {
      if (messages[i]?.role === "assistant") return messages[i].id;
    }
    return null;
  }, [messages]);

  const renderSidebar = (inDrawer = false) => (
    <Box className={`assistant-sidebar ${inDrawer ? "is-drawer" : ""}`}>
      <Box sx={{ p: 1.5, borderBottom: "1px solid #EEF2F6" }}>
        <Button
          fullWidth
          variant="contained"
          startIcon={<AddRoundedIcon />}
          onClick={() => handleNewConversation()}
          sx={{ py: 1, fontWeight: 800 }}
        >
          새 대화 시작
        </Button>
        <TextField
          size="small"
          fullWidth
          placeholder="대화 제목 검색"
          value={convSearch}
          onChange={(e) => setConvSearch(e.target.value)}
          sx={{ mt: 1.25 }}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <SearchRoundedIcon sx={{ fontSize: 17, color: "#64748B" }} />
              </InputAdornment>
            ),
          }}
        />
      </Box>

      <Box sx={{ flex: 1, overflowY: "auto", p: 1 }}>
        <Typography sx={{ px: 1, py: 0.6, fontSize: 11.5, fontWeight: 700, color: "#64748B" }}>
          내 저장된 대화 ({filteredConversations.length})
        </Typography>
        {filteredConversations.length === 0 ? (
          <Typography sx={{ px: 1.5, py: 3, fontSize: 13, color: "#94A3B8", textAlign: "center" }}>
            저장된 대화가 없습니다.
          </Typography>
        ) : (
          <Stack spacing={0.5}>
            {filteredConversations.map((conv) => {
              const active = conv.id === activeConvId;
              return (
                <Box
                  key={conv.id}
                  className={`assistant-conv-item ${active ? "is-active" : ""}`}
                  onClick={() => {
                    selectConversation(conv.id);
                    setMode("chat");
                    setSidebarOpen(false);
                  }}
                >
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5}>
                    <Stack direction="row" alignItems="center" spacing={0.9} sx={{ minWidth: 0, flex: 1 }}>
                      <ForumOutlinedIcon sx={{ fontSize: 16, color: active ? "#006E43" : "#64748B", flexShrink: 0 }} />
                      <Box sx={{ minWidth: 0 }}>
                        <Typography
                          noWrap
                          sx={{
                            fontSize: 13.3,
                            fontWeight: active ? 700 : 600,
                            color: active ? "#075A3E" : "#1E293B",
                          }}
                        >
                          {conv.title}
                        </Typography>
                        <Typography sx={{ fontSize: 11, color: "#64748B" }}>
                          메시지 {conv.message_count || 0} · {formatShortTime(conv.last_message_at)}
                        </Typography>
                      </Box>
                    </Stack>
                    <Stack direction="row" className="assistant-conv-actions" onClick={(e) => e.stopPropagation()}>
                      <Tooltip title="제목 변경">
                        <IconButton
                          size="small"
                          aria-label="제목 변경"
                          onClick={() => setRenameDialog({ open: true, conv, title: conv.title })}
                        >
                          <EditOutlinedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                      <Tooltip title="삭제">
                        <IconButton
                          size="small"
                          color="error"
                          aria-label="대화 삭제"
                          onClick={() => setDeleteDialog({ open: true, conv })}
                        >
                          <DeleteOutlineRoundedIcon sx={{ fontSize: 15 }} />
                        </IconButton>
                      </Tooltip>
                    </Stack>
                  </Stack>
                </Box>
              );
            })}
          </Stack>
        )}
      </Box>

      <Divider />
      <Box sx={{ p: 1.5, bgcolor: "#F8FAFC" }}>
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 0.4 }}>
          <Typography sx={{ fontSize: 11.5, fontWeight: 700, color: "#4E5968" }}>이용 한도</Typography>
          <Chip
            size="small"
            label="보조개 AI"
            sx={{ height: 20, fontSize: 10.5, fontWeight: 700, bgcolor: "#ECFDF5", color: "#006E43" }}
          />
        </Stack>
        <Typography sx={{ fontSize: 12, color: "#334155" }}>
          분당 {quota.minute_used}/{quota.minute_limit}회 · 오늘 {quota.daily_used}/{quota.daily_limit}회
        </Typography>
      </Box>
    </Box>
  );

  return (
    <Box className="assistant-shell">
      {!isCompact ? (
        renderSidebar(false)
      ) : (
        <Drawer
          anchor="left"
          open={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          PaperProps={{
            sx: {
              top: { xs: 57, md: 65 },
              height: { xs: "calc(100% - 57px)", md: "calc(100% - 65px)" },
            },
          }}
        >
          {renderSidebar(true)}
        </Drawer>
      )}

      <Box className="assistant-main">
        {/* Top bar */}
        <Box
          sx={{
            px: { xs: 1.25, md: 2.5 },
            py: { xs: 0.9, md: 1.25 },
            bgcolor: "#FFFFFF",
            borderBottom: "1px solid #E6EAEE",
            display: "flex",
            flexDirection: { xs: "column", md: "row" },
            alignItems: { xs: "stretch", md: "center" },
            justifyContent: "space-between",
            gap: { xs: 0.85, md: 1.5 },
          }}
        >
          <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={1} sx={{ minWidth: 0 }}>
            <Stack direction="row" alignItems="center" spacing={1} sx={{ minWidth: 0 }}>
              {isCompact && (
                <IconButton
                  size="small"
                  onClick={() => setSidebarOpen(true)}
                  aria-label="대화 목록 열기"
                  sx={{ bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}
                >
                  <HistoryRoundedIcon fontSize="small" />
                </IconButton>
              )}
              <Box
                sx={{
                  width: { xs: 30, md: 34 },
                  height: { xs: 30, md: 34 },
                  borderRadius: "10px",
                  bgcolor: "#ECFDF5",
                  color: "#006E43",
                  display: "grid",
                  placeItems: "center",
                  flexShrink: 0,
                }}
              >
                <SmartToyOutlinedIcon fontSize="small" />
              </Box>
              <Box sx={{ minWidth: 0 }}>
                <Stack direction="row" alignItems="center" spacing={0.7}>
                  <Typography sx={{ fontWeight: 800, fontSize: { xs: 15, md: 16 }, color: "#121314" }}>
                    보조개 AI
                  </Typography>
                  <Chip
                    size="small"
                    label="BETA"
                    sx={{ height: 19, fontSize: 10, fontWeight: 800, bgcolor: "#F3EEFF", color: "#6B38FB" }}
                  />
                </Stack>
                <Typography sx={{ display: { xs: "none", md: "block" }, fontSize: 12, color: "#4E5968" }}>
                  맞춤 보험 추천 · 약관/상품요약서 조회 · 직업코드 · 실시간 GA 시세 · 내 고객/문서함/청구/세무 통합 검색
                </Typography>
              </Box>
            </Stack>

            {isCompact && (
              <Stack direction="row" spacing={0.55} alignItems="center" sx={{ flexShrink: 0 }}>
                {mode === "chat" && (
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={<AutoAwesomeOutlinedIcon sx={{ fontSize: "14px !important" }} />}
                    onClick={() => setSamplesOpen(true)}
                    sx={{
                      minWidth: 0,
                      px: 0.9,
                      py: 0.42,
                      fontSize: 11.8,
                      fontWeight: 700,
                      borderRadius: "10px",
                      borderColor: "#A7F3D0",
                      color: "#006E43",
                      bgcolor: "#ECFDF5",
                    }}
                  >
                    예시
                  </Button>
                )}
                {mode === "chat" && messages.length > 0 && (
                  <IconButton
                    size="small"
                    aria-label="대화 내보내기"
                    disabled={Boolean(exportingKey)}
                    onClick={(e) => setExportMenu({ anchorEl: e.currentTarget, messageId: null })}
                    sx={{ bgcolor: "#F8FAFC", border: "1px solid #E2E8F0" }}
                  >
                    {exportingKey.endsWith(":all") ? <CircularProgress size={16} /> : <DownloadRoundedIcon fontSize="small" />}
                  </IconButton>
                )}
                <Button
                  size="small"
                  variant="contained"
                  startIcon={<AddRoundedIcon sx={{ fontSize: "16px !important" }} />}
                  onClick={() => handleNewConversation()}
                  sx={{ minWidth: 0, px: 1, py: 0.42, fontSize: 11.8, fontWeight: 800, borderRadius: "10px" }}
                >
                  새 대화
                </Button>
              </Stack>
            )}
          </Stack>

          <Stack
            direction="row"
            spacing={isCompact ? 0.75 : 1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ width: { xs: "100%", md: "auto" } }}
          >
            <Button
              size="small"
              fullWidth={isCompact}
              variant={mode === "chat" ? "contained" : "outlined"}
              startIcon={<ForumOutlinedIcon sx={{ fontSize: "16px !important" }} />}
              onClick={() => setMode("chat")}
              sx={{
                py: isCompact ? 0.55 : undefined,
                fontSize: isCompact ? 12.5 : undefined,
                fontWeight: 700,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              AI 채팅
            </Button>
            <Button
              size="small"
              fullWidth={isCompact}
              variant={mode === "kakao" ? "contained" : "outlined"}
              startIcon={<ChatBubbleOutlineRoundedIcon sx={{ fontSize: "16px !important" }} />}
              onClick={() => setMode("kakao")}
              sx={{
                py: isCompact ? 0.55 : undefined,
                fontSize: isCompact ? 12.5 : undefined,
                fontWeight: 700,
                whiteSpace: "nowrap",
                flexShrink: 0,
              }}
            >
              {isCompact ? "안부 · 위클리 카톡" : "오늘의 안부 · 위클리 카톡"}
            </Button>
            {!isCompact && mode === "chat" && (
              <Button
                size="small"
                variant="outlined"
                startIcon={<AutoAwesomeOutlinedIcon />}
                onClick={() => setSamplesOpen(true)}
                sx={{
                  borderColor: "#A7F3D0",
                  color: "#006E43",
                  bgcolor: "#ECFDF5",
                  fontWeight: 700,
                  whiteSpace: "nowrap",
                  flexShrink: 0,
                }}
              >
                예시 질문
              </Button>
            )}
            {!isCompact && mode === "chat" && messages.length > 0 && (
              <Stack direction="row" spacing={0.5} sx={{ ml: 1 }}>
                <Tooltip title="전체 대화 PDF 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "pdf:all" ? <CircularProgress size={13} /> : <PictureAsPdfOutlinedIcon />}
                    onClick={() => handleExport("pdf")}
                    data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                    disabled={Boolean(exportingKey)}
                  >
                    PDF
                  </Button>
                </Tooltip>
                <Tooltip title="전체 대화 Word(.docx) 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "docx:all" ? <CircularProgress size={13} /> : <DescriptionOutlinedIcon />}
                    onClick={() => handleExport("docx")}
                    data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                    disabled={Boolean(exportingKey)}
                  >
                    Word
                  </Button>
                </Tooltip>
                <Tooltip title="전체 대화 Excel(.xlsx) 다운로드">
                  <Button
                    size="small"
                    variant="outlined"
                    startIcon={exportingKey === "xlsx:all" ? <CircularProgress size={13} /> : <TableChartOutlinedIcon />}
                    onClick={() => handleExport("xlsx")}
                    data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                    disabled={Boolean(exportingKey)}
                  >
                    Excel
                  </Button>
                </Tooltip>
              </Stack>
            )}
          </Stack>
        </Box>

        {schemaError ? (
          <Box sx={{ p: 3 }}>
            <Alert severity="warning">{schemaError}</Alert>
          </Box>
        ) : mode === "kakao" ? (
          <KakaoSuggestionsPanel
            isAdmin={user?.role === "ADMIN"}
            onCustomizeWithAi={handleCustomizeKakao}
            onNotify={notify}
          />
        ) : (
          <>
            <Box className="assistant-messages">
              {loadingInit || loadingConv ? (
                <Box sx={{ py: 8, display: "grid", placeItems: "center" }}>
                  <CircularProgress size={30} />
                </Box>
              ) : messages.length === 0 ? (
                <Box sx={{ width: "100%", py: { xs: 0.5, md: 2 } }}>
                  {isCompact ? (
                    <Box sx={{ mb: 1.25 }}>
                      <Typography sx={{ fontWeight: 800, fontSize: 16.5, color: "#075A3E", mb: 0.25 }}>
                        무엇을 도와드릴까요?
                      </Typography>
                      <Typography sx={{ fontSize: 12.2, color: "#4E5968" }}>
                        약관·보험 추천·직업코드·내 고객 조회까지 바로 물어보세요.
                      </Typography>
                      <Box className="assistant-chip-strip" sx={{ mt: 1.1 }}>
                        {STARTER_GROUPS.map((grp) => (
                          <Chip
                            key={grp.key}
                            label={grp.label}
                            size="small"
                            clickable
                            color={starterGroup === grp.key ? "primary" : "default"}
                            variant={starterGroup === grp.key ? "filled" : "outlined"}
                            onClick={() => setStarterGroup(grp.key)}
                            sx={{ fontWeight: 700, fontSize: 12 }}
                          />
                        ))}
                      </Box>
                    </Box>
                  ) : (
                    <Paper
                      elevation={0}
                      sx={{
                        p: 2.75,
                        borderRadius: "18px",
                        border: "1px solid #D1FAE5",
                        bgcolor: "#FFFFFF",
                        mb: 2.25,
                      }}
                    >
                      <Typography sx={{ fontWeight: 800, fontSize: 19, color: "#075A3E", mb: 0.75 }}>
                        무엇을 도와드릴까요?
                      </Typography>
                      <Typography sx={{ fontSize: 14, color: "#4E5968", lineHeight: 1.6 }}>
                        <strong>병력·연령 맞춤 보험사 추천</strong>, <strong>보험사 약관·상품요약서 조항 확인</strong>,{" "}
                        <strong>직업코드·상해급수</strong>, <strong>실시간 GA 설계 시세</strong>부터{" "}
                        <strong>내 고객·문서함·전산등록·청구 팩스·세무 장부</strong> 조회까지 한 번에 물어보세요.
                        PDF나 이미지 파일을 첨부해 바로 분석할 수도 있습니다.
                      </Typography>
                    </Paper>
                  )}

                  <Box
                    sx={{
                      display: "grid",
                      gridTemplateColumns: {
                        xs: "minmax(0, 1fr)",
                        sm: "repeat(2, minmax(0, 1fr))",
                        lg: "repeat(3, minmax(0, 1fr))",
                        xl: "repeat(4, minmax(0, 1fr))",
                      },
                      gap: { xs: 0.9, md: 1.25 },
                    }}
                  >
                    {visibleStarterCards.map((card) => (
                      <Paper
                        key={card.title}
                        elevation={0}
                        onClick={() => handleStarterCardClick(card)}
                        sx={{
                          p: { xs: 1.25, md: 1.75 },
                          borderRadius: "14px",
                          border: "1px solid #E6EAEE",
                          bgcolor: "#FFFFFF",
                          cursor: "pointer",
                          display: "flex",
                          flexDirection: "column",
                          height: "100%",
                          boxSizing: "border-box",
                          transition: "border-color 0.15s ease, transform 0.15s ease",
                          "&:hover": {
                            borderColor: "#03C75A",
                            transform: "translateY(-1px)",
                          },
                        }}
                      >
                        <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.65 }}>
                          <Chip
                            size="small"
                            label={card.badge}
                            sx={{
                              height: 19,
                              fontSize: 10.5,
                              fontWeight: 700,
                              bgcolor: card.badgeBg,
                              color: card.badgeColor,
                            }}
                          />
                          <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: card.behavior === "prefill" ? "#0369A1" : "#006E43" }}>
                            {card.behavior === "prefill" ? "입력 채우기" : "바로 질문"}
                          </Typography>
                        </Stack>
                        <Typography sx={{ fontWeight: 800, fontSize: { xs: 13.6, md: 14.2 }, color: "#121314", mb: 0.35 }}>
                          {card.title}
                        </Typography>
                        {isCompact ? (
                          <Typography noWrap sx={{ fontSize: 12, color: "#4E5968" }}>
                            {card.prompt}
                          </Typography>
                        ) : (
                          <>
                            <Typography sx={{ fontSize: 12.4, color: "#4E5968", lineHeight: 1.5, mb: 1.1 }}>
                              {card.desc}
                            </Typography>
                            <Typography sx={{ mt: "auto", fontSize: 12.2, color: "#006E43", fontWeight: 600, lineHeight: 1.45 }}>
                              “{card.prompt}”
                            </Typography>
                          </>
                        )}
                      </Paper>
                    ))}
                  </Box>
                </Box>
              ) : (
                <Stack spacing={2} sx={{ width: "100%" }}>
                  {messages.map((msg) => {
                    const isUser = msg.role === "user";
                    const copied = copiedMsgId === msg.id;
                    const meta = msg.metadata || {};
                    const toolLabels = meta.tool_labels || [];
                    const refs = meta.references || [];
                    const followUps = meta.follow_ups || [];
                    const msgAttachments = meta.attachments || [];
                    const isPersisted = typeof msg.id === "number";
                    const isLatestAssistant = !isUser && msg.id === lastAssistantMsgId && !sending;

                    if (isUser) {
                      return (
                        <Box key={msg.id} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "flex-end" }}>
                          <Box className="assistant-bubble-user">
                            {msgAttachments.length > 0 && (
                              <Stack direction="row" spacing={0.5} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                                {msgAttachments.map((att, idx) => (
                                  <Chip
                                    key={`${att.filename}-${idx}`}
                                    size="small"
                                    icon={<InsertDriveFileOutlinedIcon sx={{ fontSize: "13px !important", color: "#ECFDF5 !important" }} />}
                                    label={`${att.filename} (${formatFileSize(att.size_bytes)})`}
                                    sx={{
                                      height: 22,
                                      fontSize: 11,
                                      bgcolor: "rgba(255,255,255,0.18)",
                                      color: "#FFFFFF",
                                      maxWidth: 260,
                                    }}
                                  />
                                ))}
                              </Stack>
                            )}
                            <Typography sx={{ fontSize: 14, lineHeight: 1.6, whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
                              {msg.content}
                            </Typography>
                          </Box>
                          <Stack direction="row" spacing={1} alignItems="center" sx={{ mt: 0.4, px: 0.5 }}>
                            <Typography sx={{ fontSize: 11, color: "#64748B" }}>
                              {formatShortTime(msg.created_at)}
                            </Typography>
                            <Button
                              size="small"
                              variant="text"
                              startIcon={copied ? <CheckRoundedIcon sx={{ fontSize: 14 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />}
                              onClick={() => handleCopyText(msg.id, msg.content, "질문")}
                              sx={{ minWidth: 0, py: 0.2, px: 0.8, fontSize: 11.5, color: "#4E5968" }}
                            >
                              {copied ? "복사됨" : "복사"}
                            </Button>
                          </Stack>
                        </Box>
                      );
                    }

                    return (
                      <Box key={msg.id} sx={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "stretch" }}>
                        <Box className="assistant-bubble-ai">
                          {toolLabels.length > 0 && (
                            <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mb: 1 }}>
                              {toolLabels.map((label) => (
                                <Chip
                                  key={label}
                                  size="small"
                                  label={`조회: ${label}`}
                                  sx={{ height: 20, fontSize: 10.8, fontWeight: 700, bgcolor: "#ECFDF5", color: "#006E43" }}
                                />
                              ))}
                            </Stack>
                          )}

                          <AssistantMarkdown content={msg.content} />

                          {refs.length > 0 && (
                            <Box sx={{ mt: 1.35, pt: 1.1, borderTop: "1px dashed #E2E8F0" }}>
                              <Typography sx={{ fontSize: 11.3, fontWeight: 700, color: "#4E5968", mb: 0.65 }}>
                                바로가기 · 참고 자료
                              </Typography>
                              <Stack direction="row" spacing={0.65} flexWrap="wrap" useFlexGap>
                                {refs.map((ref, idx) => (
                                  <Chip
                                    key={`${ref.url}-${idx}`}
                                    size="small"
                                    clickable
                                    icon={<OpenInNewRoundedIcon sx={{ fontSize: "13px !important" }} />}
                                    label={ref.subtitle ? `${ref.title} · ${ref.subtitle}` : ref.title}
                                    onClick={() => handleReferenceClick(ref)}
                                    variant="outlined"
                                    sx={{
                                      maxWidth: { xs: "100%", sm: 340 },
                                      borderColor: ref.type === "policy_pdf" ? "#7DD3FC" : "#CBD5E1",
                                      bgcolor: ref.type === "policy_pdf" ? "#F0F9FF" : "#F8FAFC",
                                      "& .MuiChip-label": { fontSize: 11.8 },
                                    }}
                                  />
                                ))}
                              </Stack>
                            </Box>
                          )}

                          <Stack
                            direction="row"
                            justifyContent="space-between"
                            alignItems="center"
                            flexWrap="wrap"
                            useFlexGap
                            sx={{ mt: 1.15, pt: 0.9, borderTop: "1px solid #F1F5F9", gap: 0.6 }}
                          >
                            <Typography sx={{ fontSize: 11, color: "#94A3B8" }}>
                              {formatShortTime(msg.created_at)}
                              {!isCompact && meta?.usage?.total_tokens ? ` · ${meta.usage.total_tokens.toLocaleString()} tok` : ""}
                            </Typography>
                            <Stack direction="row" spacing={0.4} alignItems="center" flexWrap="wrap" useFlexGap>
                              <Button
                                size="small"
                                variant="text"
                                startIcon={copied ? <CheckRoundedIcon sx={{ fontSize: 14 }} /> : <ContentCopyRoundedIcon sx={{ fontSize: 14 }} />}
                                onClick={() => handleCopyText(msg.id, msg.content, "답변")}
                                sx={{ minWidth: 0, py: 0.25, px: 0.75, fontSize: 12, color: "#334155" }}
                              >
                                {copied ? "복사됨" : isCompact ? "복사" : "답변 복사"}
                              </Button>
                              <BojogaeTalkButton
                                size="small"
                                compact
                                icon={isMobileShare ? <ShareOutlinedIcon sx={{ fontSize: 14 }} /> : null}
                                loading={sendingTalkMsgId === msg.id}
                                data-disabled-reason="발송 중입니다. 발송이 끝난 후 다시 시도해 주세요."
                                disabled={Boolean(sendingTalkMsgId)}
                                onClick={() => handleSendMessageToTalk(msg.id, msg.content)}
                              >
                                {sendingTalkMsgId === msg.id
                                  ? isMobileShare
                                    ? "공유 중…"
                                    : "전달 중…"
                                  : isMobileShare
                                    ? "카톡 공유"
                                    : "보조개톡 보내기"}
                              </BojogaeTalkButton>
                              {isPersisted &&
                                (isCompact ? (
                                  <Button
                                    size="small"
                                    variant="text"
                                    startIcon={
                                      exportingKey.endsWith(`:${msg.id}`) ? (
                                        <CircularProgress size={12} />
                                      ) : (
                                        <DownloadRoundedIcon sx={{ fontSize: 15 }} />
                                      )
                                    }
                                    onClick={(e) => setExportMenu({ anchorEl: e.currentTarget, messageId: msg.id })}
                                    disabled={Boolean(exportingKey)}
                                    sx={{ minWidth: 0, py: 0.25, px: 0.75, fontSize: 12, color: "#334155" }}
                                  >
                                    저장
                                  </Button>
                                ) : (
                                  <>
                                    <Button
                                      size="small"
                                      variant="text"
                                      startIcon={
                                        exportingKey === `pdf:${msg.id}` ? (
                                          <CircularProgress size={12} />
                                        ) : (
                                          <PictureAsPdfOutlinedIcon sx={{ fontSize: 14 }} />
                                        )
                                      }
                                      onClick={() => handleExport("pdf", msg.id)}
                                      data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                                      disabled={Boolean(exportingKey)}
                                      sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                    >
                                      PDF
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="text"
                                      startIcon={
                                        exportingKey === `docx:${msg.id}` ? (
                                          <CircularProgress size={12} />
                                        ) : (
                                          <DescriptionOutlinedIcon sx={{ fontSize: 14 }} />
                                        )
                                      }
                                      onClick={() => handleExport("docx", msg.id)}
                                      data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                                      disabled={Boolean(exportingKey)}
                                      sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                    >
                                      Word
                                    </Button>
                                    <Button
                                      size="small"
                                      variant="text"
                                      startIcon={
                                        exportingKey === `xlsx:${msg.id}` ? (
                                          <CircularProgress size={12} />
                                        ) : (
                                          <TableChartOutlinedIcon sx={{ fontSize: 14 }} />
                                        )
                                      }
                                      onClick={() => handleExport("xlsx", msg.id)}
                                      data-disabled-reason="파일을 준비하고 있습니다. 완료 후 다시 시도해 주세요."
                                      disabled={Boolean(exportingKey)}
                                      sx={{ minWidth: 0, py: 0.25, px: 0.8, fontSize: 12, color: "#334155" }}
                                    >
                                      Excel
                                    </Button>
                                  </>
                                ))}
                            </Stack>
                          </Stack>
                        </Box>

                        {isLatestAssistant && followUps.length > 0 && (
                          <Box className="assistant-chip-strip" sx={{ mt: 0.85, pl: 0.25 }}>
                            {followUps.map((fq) => (
                              <Chip
                                key={fq}
                                label={fq}
                                size="small"
                                clickable
                                onClick={() => handleSend(fq)}
                                sx={{
                                  bgcolor: "#FFFFFF",
                                  border: "1px solid #A7F3D0",
                                  color: "#006E43",
                                  fontWeight: 600,
                                  fontSize: 11.8,
                                  "&:hover": { bgcolor: "#ECFDF5" },
                                }}
                              />
                            ))}
                          </Box>
                        )}
                      </Box>
                    );
                  })}

                  {sending && (
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1.1, px: 0.75, py: 0.5 }}>
                      <CircularProgress size={17} />
                      <Typography sx={{ fontSize: 13, color: "#4E5968", fontWeight: 600 }}>
                        {streamStatus || "보조개 AI가 내 데이터와 보험 약관을 확인해 답변을 작성하고 있습니다…"}
                      </Typography>
                    </Box>
                  )}
                  <Box
                    ref={messagesEndRef}
                    sx={{
                      height: 1,
                      scrollMarginBottom: `${composerHeight + (isCompact ? 76 : 24)}px`,
                    }}
                  />
                </Stack>
              )}
            </Box>

            {/* Bottom composer */}
            <Box ref={composerRef} className="assistant-composer-wrap">
              <Box sx={{ width: "100%" }}>
                {(!isCompact || quickChipsOpen) && (
                  <Box
                    className={isCompact ? "assistant-chip-strip" : undefined}
                    sx={{
                      mb: 0.85,
                      ...(!isCompact
                        ? { display: "flex", flexWrap: "wrap", gap: 0.75 }
                        : {}),
                    }}
                  >
                    {QUICK_CHIPS.map((chip) => (
                      <Chip
                        key={chip.label}
                        label={chip.label}
                        size="small"
                        clickable
                        onClick={() => {
                          setDraft((prev) => (prev ? `${prev}\n${chip.text}` : chip.text));
                          if (isCompact) setQuickChipsOpen(false);
                          inputRef.current?.focus({ preventScroll: true });
                        }}
                        sx={{
                          bgcolor: "#F8FAFC",
                          border: "1px solid #E2E8F0",
                          fontSize: 11.8,
                          "&:hover": { bgcolor: "#ECFDF5", borderColor: "#A7F3D0" },
                        }}
                      />
                    ))}
                  </Box>
                )}

                {attachments.length > 0 && (
                  <Stack direction="row" spacing={0.6} flexWrap="wrap" useFlexGap sx={{ mb: 0.75 }}>
                    {attachments.map((file, idx) => (
                      <Chip
                        key={`${file.name}-${idx}`}
                        size="small"
                        icon={<InsertDriveFileOutlinedIcon sx={{ fontSize: "14px !important" }} />}
                        label={`${file.name} (${formatFileSize(file.size)})`}
                        onDelete={() => setAttachments((prev) => prev.filter((_, i) => i !== idx))}
                        sx={{ bgcolor: "#ECFDF5", border: "1px solid #A7F3D0", maxWidth: "100%" }}
                      />
                    ))}
                  </Stack>
                )}

                <input
                  ref={fileInputRef}
                  type="file"
                  accept={ACCEPTED_FILE_TYPES}
                  multiple
                  hidden
                  onChange={handleFilesSelected}
                />

                <Stack direction="row" spacing={isCompact ? 0.65 : 1} alignItems="flex-end">
                  {isCompact && (
                    <Tooltip title="빠른 질문">
                      <IconButton
                        size="small"
                        aria-label="빠른 질문 열기"
                        onClick={() => setQuickChipsOpen((prev) => !prev)}
                        sx={{
                          width: 38,
                          height: 38,
                          mb: 0.25,
                          borderRadius: "10px",
                          bgcolor: quickChipsOpen ? "#ECFDF5" : "#F8FAFC",
                          color: quickChipsOpen ? "#006E43" : "#4E5968",
                          border: "1px solid",
                          borderColor: quickChipsOpen ? "#6EE7B7" : "#E2E8F0",
                          flexShrink: 0,
                        }}
                      >
                        <BoltRoundedIcon fontSize="small" />
                      </IconButton>
                    </Tooltip>
                  )}

                  <Tooltip title="PDF·이미지 첨부 (최대 2개, 각 15MB)">
                    <IconButton
                      size="small"
                      aria-label="파일 첨부"
                      disabled={sending || attachments.length >= MAX_ATTACHMENTS}
                      onClick={() => fileInputRef.current?.click()}
                      sx={{
                        width: isCompact ? 38 : 44,
                        height: isCompact ? 38 : 44,
                        mb: isCompact ? 0.25 : 0.6,
                        borderRadius: "10px",
                        bgcolor: "#F8FAFC",
                        color: "#4E5968",
                        border: "1px solid #E2E8F0",
                        flexShrink: 0,
                      }}
                    >
                      <AttachFileRoundedIcon fontSize="small" />
                    </IconButton>
                  </Tooltip>

                  <TextField
                    data-guide-field="draft"
                    inputRef={inputRef}
                    fullWidth
                    multiline
                    minRows={isCompact ? 1 : 2}
                    maxRows={isCompact ? 4 : 6}
                    placeholder={
                      isCompact
                        ? "약관·보험 추천·내 고객 무엇이든 물어보세요"
                        : "병력 맞춤 보험 추천, 약관·상품요약서 조항 확인, 직업코드, 내 고객·문서함·청구·세무 조회까지 물어보세요. (Enter 전송 · Shift+Enter 줄바꿈)"
                    }
                    value={draft}
                    onChange={(e) => setDraft(e.target.value.slice(0, MAX_MESSAGE_CHARS))}
                    onKeyDown={(e) => {
                      if (!isCompact && e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
                        e.preventDefault();
                        handleSend();
                      }
                    }}
                    inputProps={{ readOnly: sending }}
                    sx={{
                      "& .MuiOutlinedInput-root": {
                        borderRadius: "14px",
                        bgcolor: "#F8FAFC",
                        py: isCompact ? 0.85 : undefined,
                        fontSize: isCompact ? 14 : undefined,
                      },
                    }}
                  />

                  {isCompact ? (
                    <IconButton
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSend()}
                      aria-label="전송"
                      aria-busy={Boolean(sending)}
                      disabled={sending || !draft.trim()}
                      sx={{
                        width: 40,
                        height: 40,
                        mb: 0.15,
                        borderRadius: "12px",
                        flexShrink: 0,
                        bgcolor: sending || !draft.trim() ? "#E2E8F0" : "#006E43",
                        color: sending || !draft.trim() ? "#94A3B8" : "#FFFFFF",
                        "&:hover": { bgcolor: "#005A36" },
                      }}
                    >
                      {sending ? <CircularProgress size={16} color="inherit" /> : <SendRoundedIcon fontSize="small" />}
                    </IconButton>
                  ) : (
                    <Button
                      variant="contained"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => handleSend()}
                      aria-busy={Boolean(sending)}
                      data-disabled-reason="보낼 메시지를 입력해 주세요."
                      data-focus-field="draft"
                      disabled={sending || !draft.trim()}
                      sx={{ height: 54, px: 2.5, borderRadius: "14px", flexShrink: 0 }}
                      endIcon={sending ? <CircularProgress size={16} color="inherit" /> : <SendRoundedIcon />}
                    >
                      전송
                    </Button>
                  )}
                </Stack>

                <Stack
                  direction="row"
                  justifyContent="space-between"
                  alignItems="center"
                  spacing={1}
                  sx={{ mt: isCompact ? 0.45 : 0.7 }}
                >
                  <Typography
                    noWrap={isCompact}
                    sx={{ fontSize: isCompact ? 10.5 : 11.2, color: "#64748B", minWidth: 0, flex: 1 }}
                  >
                    {isCompact ? ASSISTANT_DISCLAIMER_SHORT : ASSISTANT_DISCLAIMER}
                  </Typography>
                  {(!isCompact || draft.length >= 2000) && (
                    <Typography
                      sx={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: draft.length >= MAX_MESSAGE_CHARS ? "#F04452" : "#64748B",
                        flexShrink: 0,
                      }}
                    >
                      {draft.length.toLocaleString()} / {MAX_MESSAGE_CHARS.toLocaleString()}자
                    </Typography>
                  )}
                </Stack>
              </Box>
            </Box>
          </>
        )}
      </Box>

      {/* Sample questions sheet (always re-openable, even mid-conversation) */}
      {isCompact ? (
        <Drawer
          anchor="bottom"
          open={samplesOpen}
          onClose={() => setSamplesOpen(false)}
          PaperProps={{
            sx: {
              borderRadius: "18px 18px 0 0",
              maxHeight: "78dvh",
              display: "flex",
              flexDirection: "column",
            },
          }}
        >
          <Box sx={{ px: 2, pt: 1.5, pb: 1, borderBottom: "1px solid #EEF2F6" }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between" sx={{ mb: 0.75 }}>
              <Stack direction="row" alignItems="center" spacing={0.75}>
                <AutoAwesomeOutlinedIcon sx={{ fontSize: 18, color: "#006E43" }} />
                <Typography sx={{ fontWeight: 800, fontSize: 15.5, color: "#0F172A" }}>
                  예시 질문 선택
                </Typography>
              </Stack>
              <Stack direction="row" alignItems="center" spacing={0.5}>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={sampleInNewChat}
                      onChange={(e) => setSampleInNewChat(e.target.checked)}
                    />
                  }
                  label={<Typography sx={{ fontSize: 11.5, fontWeight: 700, color: "#475569" }}>새 대화로</Typography>}
                  sx={{ mr: 0.25 }}
                />
                <IconButton size="small" aria-label="예시 질문 닫기" onClick={() => setSamplesOpen(false)}>
                  <CloseRoundedIcon fontSize="small" />
                </IconButton>
              </Stack>
            </Stack>
            <Box className="assistant-chip-strip">
              {STARTER_GROUPS.map((grp) => (
                <Chip
                  key={grp.key}
                  label={grp.label}
                  size="small"
                  clickable
                  color={starterGroup === grp.key ? "primary" : "default"}
                  variant={starterGroup === grp.key ? "filled" : "outlined"}
                  onClick={() => setStarterGroup(grp.key)}
                  sx={{ fontWeight: 700, fontSize: 12 }}
                />
              ))}
            </Box>
          </Box>
          <Box sx={{ p: 1.5, overflowY: "auto" }}>
            <Stack spacing={0.9}>
              {STARTER_CARDS.filter((card) => card.group === (starterGroup === "ALL" ? "recommend" : starterGroup)).map((card) => (
                <Paper
                  key={card.title}
                  elevation={0}
                  onClick={() => handleStarterCardClick(card, { fromSheet: true })}
                  sx={{
                    p: 1.25,
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    cursor: "pointer",
                    "&:active": { bgcolor: "#F0FDF4", borderColor: "#03C75A" },
                  }}
                >
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.5 }}>
                    <Chip
                      size="small"
                      label={card.badge}
                      sx={{ height: 19, fontSize: 10.5, fontWeight: 700, bgcolor: card.badgeBg, color: card.badgeColor }}
                    />
                    <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: card.behavior === "prefill" ? "#0369A1" : "#006E43" }}>
                      {card.behavior === "prefill" ? "입력 채우기" : "바로 질문"}
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontWeight: 800, fontSize: 13.5, color: "#121314", mb: 0.3 }}>
                    {card.title}
                  </Typography>
                  <Typography sx={{ fontSize: 12, color: "#4E5968", lineHeight: 1.45 }}>
                    “{card.prompt}”
                  </Typography>
                </Paper>
              ))}
            </Stack>
          </Box>
        </Drawer>
      ) : (
        <Dialog open={samplesOpen} onClose={() => setSamplesOpen(false)} maxWidth="md" fullWidth>
          <DialogTitle sx={{ pb: 1 }}>
            <Stack direction="row" alignItems="center" justifyContent="space-between">
              <Stack direction="row" alignItems="center" spacing={0.8}>
                <AutoAwesomeOutlinedIcon sx={{ color: "#006E43" }} />
                <Typography sx={{ fontWeight: 800, fontSize: 17 }}>예시 질문 선택</Typography>
              </Stack>
              <Stack direction="row" alignItems="center" spacing={1}>
                <FormControlLabel
                  control={
                    <Switch
                      size="small"
                      checked={sampleInNewChat}
                      onChange={(e) => setSampleInNewChat(e.target.checked)}
                    />
                  }
                  label={<Typography sx={{ fontSize: 12.5, fontWeight: 700, color: "#475569" }}>새 대화로 시작</Typography>}
                />
                <IconButton size="small" aria-label="예시 질문 닫기" onClick={() => setSamplesOpen(false)}>
                  <CloseRoundedIcon />
                </IconButton>
              </Stack>
            </Stack>
            <Stack direction="row" spacing={0.75} sx={{ mt: 1.25 }}>
              <Chip
                label="전체"
                size="small"
                clickable
                color={starterGroup === "ALL" ? "primary" : "default"}
                variant={starterGroup === "ALL" ? "filled" : "outlined"}
                onClick={() => setStarterGroup("ALL")}
                sx={{ fontWeight: 700 }}
              />
              {STARTER_GROUPS.map((grp) => (
                <Chip
                  key={grp.key}
                  label={grp.label}
                  size="small"
                  clickable
                  color={starterGroup === grp.key ? "primary" : "default"}
                  variant={starterGroup === grp.key ? "filled" : "outlined"}
                  onClick={() => setStarterGroup(grp.key)}
                  sx={{ fontWeight: 700 }}
                />
              ))}
            </Stack>
          </DialogTitle>
          <DialogContent dividers sx={{ maxHeight: "65vh" }}>
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(2, minmax(0, 1fr))",
                gap: 1.25,
              }}
            >
              {STARTER_CARDS.filter((card) => starterGroup === "ALL" || card.group === starterGroup).map((card) => (
                <Paper
                  key={card.title}
                  elevation={0}
                  onClick={() => handleStarterCardClick(card, { fromSheet: true })}
                  sx={{
                    p: 1.5,
                    borderRadius: "12px",
                    border: "1px solid #E2E8F0",
                    cursor: "pointer",
                    display: "flex",
                    flexDirection: "column",
                    "&:hover": { borderColor: "#03C75A", bgcolor: "#F0FDF4" },
                  }}
                >
                  <Stack direction="row" alignItems="center" justifyContent="space-between" spacing={0.5} sx={{ mb: 0.6 }}>
                    <Chip
                      size="small"
                      label={card.badge}
                      sx={{ height: 19, fontSize: 10.5, fontWeight: 700, bgcolor: card.badgeBg, color: card.badgeColor }}
                    />
                    <Typography sx={{ fontSize: 10.5, fontWeight: 700, color: card.behavior === "prefill" ? "#0369A1" : "#006E43" }}>
                      {card.behavior === "prefill" ? "입력 채우기" : "바로 질문"}
                    </Typography>
                  </Stack>
                  <Typography sx={{ fontWeight: 800, fontSize: 13.8, color: "#121314", mb: 0.35 }}>
                    {card.title}
                  </Typography>
                  <Typography sx={{ fontSize: 12.2, color: "#4E5968", lineHeight: 1.45, mb: 0.75 }}>
                    {card.desc}
                  </Typography>
                  <Typography sx={{ mt: "auto", fontSize: 12, color: "#006E43", fontWeight: 600 }}>
                    “{card.prompt}”
                  </Typography>
                </Paper>
              ))}
            </Box>
          </DialogContent>
        </Dialog>
      )}

      {/* Export format menu (mobile header + per-message) */}
      <Menu
        anchorEl={exportMenu.anchorEl}
        open={Boolean(exportMenu.anchorEl)}
        onClose={() => setExportMenu({ anchorEl: null, messageId: null })}
      >
        <MenuItem onClick={() => handleExport("pdf", exportMenu.messageId)}>
          <ListItemIcon><PictureAsPdfOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>PDF 저장</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleExport("docx", exportMenu.messageId)}>
          <ListItemIcon><DescriptionOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Word(.docx) 저장</ListItemText>
        </MenuItem>
        <MenuItem onClick={() => handleExport("xlsx", exportMenu.messageId)}>
          <ListItemIcon><TableChartOutlinedIcon fontSize="small" /></ListItemIcon>
          <ListItemText>Excel(.xlsx) 저장</ListItemText>
        </MenuItem>
      </Menu>

      {/* Rename dialog */}
      <Dialog open={renameDialog.open} onClose={() => setRenameDialog({ open: false, conv: null, title: "" })} maxWidth="xs" fullWidth>
        <DialogTitle>대화 제목 변경</DialogTitle>
        <DialogContent>
          <TextField
            data-guide-field="title"
            autoFocus
            fullWidth
            size="small"
            margin="dense"
            value={renameDialog.title}
            onChange={(e) => setRenameDialog((prev) => ({ ...prev, title: e.target.value.slice(0, 200) }))}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleRenameSubmit();
            }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setRenameDialog({ open: false, conv: null, title: "" })}>취소</Button>
          <Button
            variant="contained"
            onClick={handleRenameSubmit}
            data-disabled-reason="대화 제목을 입력해 주세요."
            data-focus-field="title"
            disabled={!renameDialog.title.trim()}
          >
            저장
          </Button>
        </DialogActions>
      </Dialog>

      {/* Delete confirmation dialog */}
      <Dialog open={deleteDialog.open} onClose={() => setDeleteDialog({ open: false, conv: null })} maxWidth="xs" fullWidth>
        <DialogTitle>대화 삭제</DialogTitle>
        <DialogContent>
          <Typography sx={{ fontSize: 14, color: "#334155" }}>
            &ldquo;{deleteDialog.conv?.title}&rdquo; 대화를 삭제할까요? 삭제된 대화는 복구할 수 없습니다.
          </Typography>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setDeleteDialog({ open: false, conv: null })}>취소</Button>
          <Button variant="contained" color="error" onClick={handleConfirmDeleteConv}>
            삭제
          </Button>
        </DialogActions>
      </Dialog>

      <Snackbar
        open={toast.open}
        autoHideDuration={2600}
        onClose={() => setToast((prev) => ({ ...prev, open: false }))}
        anchorOrigin={{ vertical: "bottom", horizontal: "center" }}
        sx={{ bottom: { xs: "calc(76px + env(safe-area-inset-bottom, 0px))", md: 24 } }}
      >
        <Alert severity={toast.severity} onClose={() => setToast((prev) => ({ ...prev, open: false }))}>
          {toast.message}
        </Alert>
      </Snackbar>
    </Box>
  );
}
