import { isAndroidWebView } from "../utils/android-webview.js";
import { hasAdminPermission } from "../auth/admin-permissions.js";
import {
  BADGE_PRESETS,
  BADGE_TONES,
  createMenuEngine,
  isCustomGroupKey,
  moveItemByDrop,
  moveItemByOffset,
  normalizeMenuBadge,
} from "./menu-tree-utils.js";

export {
  BADGE_PRESETS,
  BADGE_TONES,
  isCustomGroupKey,
  moveItemByDrop,
  moveItemByOffset,
  normalizeMenuBadge,
};

export const DEFAULT_USER_MENU_ITEMS = [
  {
    key: "proposals",
    label: "보고서 만들기",
    default_label: "보고서 만들기",
    kind: "hero",
    path: "/proposals",
    prefix: null,
    icon_key: "auto_awesome",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "home",
    label: "Home",
    default_label: "Home",
    kind: "item",
    path: "/home",
    prefix: null,
    icon_key: "home",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "insurers",
    label: "보험사 정보·링크",
    default_label: "보험사 정보·링크",
    kind: "item",
    path: "/insurers",
    prefix: null,
    icon_key: "account_balance",
    tone: "blue",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "boards_insurance_knowledge",
    label: "보험 지식·상담자료",
    default_label: "보험 지식·상담자료",
    kind: "item",
    path: "/boards/insurance-knowledge",
    prefix: "/boards/insurance-knowledge",
    icon_key: "library_books",
    tone: "purple",
    audience: "ALL",
    visible: true,
    badge: { text: "21종", tone: "purple" },
    children: [],
  },
  {
    key: "proposal_market_trends",
    label: "설계 트렌드",
    default_label: "설계 트렌드",
    kind: "item",
    path: "/proposal-trends",
    prefix: null,
    icon_key: "analytics",
    tone: "indigo",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "plans",
    label: "요금 안내",
    default_label: "요금 안내",
    kind: "item",
    path: "/plans",
    prefix: null,
    icon_key: "info",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "claims",
    label: "보험금 청구",
    default_label: "보험금 청구",
    kind: "group",
    path: null,
    prefix: "/claims/",
    icon_key: "receipt_long",
    tone: "green",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "claims_new", label: "청구", default_label: "청구", path: "/claims/new", visible: true, badge: null },
      { key: "claims_history", label: "청구내역", default_label: "청구내역", path: "/claims/history", visible: true, badge: null },
    ],
  },
  {
    key: "customers",
    label: "고객관리",
    default_label: "고객관리",
    kind: "group",
    path: null,
    prefix: "/crm/customer-menu/",
    icon_key: "contact_page",
    tone: "indigo",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "crm_customers", label: "내 고객", default_label: "내 고객", path: "/crm/customers", visible: true, badge: null },
      { key: "crm_contracts", label: "내 계약", default_label: "내 계약", path: "/crm/contracts", visible: true, badge: null },
      { key: "crm_documents", label: "고객 문서함", default_label: "고객 문서함", path: "/crm/documents", visible: true, badge: null },
      { key: "crm_portal", label: "고객 포털 (1:1 상담)", default_label: "고객 포털 (1:1 상담)", path: "/crm/portal", visible: true, badge: { text: "NEW", tone: "blue" } },
    ],
  },
  {
    key: "kakao_templates",
    label: "카톡 상용구/서명 관리",
    default_label: "카톡 상용구/서명 관리",
    kind: "group",
    path: null,
    prefix: "/kakao-message-templates/",
    icon_key: "chat_bubble",
    tone: "amber",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "kakao_snippets", label: "상용구", default_label: "상용구", path: "/kakao-message-templates/snippets", visible: true, badge: null },
      { key: "kakao_signatures", label: "서명", default_label: "서명", path: "/kakao-message-templates/signatures", visible: true, badge: null },
      { key: "kakao_absence_preset", label: "부재 안내 설정", default_label: "부재 안내 설정", path: "/kakao-message-templates/absence-preset", visible: true, badge: null },
      { key: "kakao_design_managers", label: "설계 매니저 설정", default_label: "설계 매니저 설정", path: "/kakao-message-templates/design-managers", visible: true, badge: null },
    ],
  },
  {
    key: "crm_google_calendar",
    label: "캘린더(달력)",
    default_label: "캘린더(달력)",
    kind: "item",
    path: "/crm/calendar-sync",
    prefix: null,
    icon_key: "calendar_month",
    tone: "blue",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "crm_tasks",
    label: "할 일·방문 일정",
    default_label: "할 일·방문 일정",
    kind: "item",
    path: "/crm/tasks",
    prefix: null,
    icon_key: "calendar_month",
    tone: "rose",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "tax_automation",
    label: "세무자동화",
    default_label: "세무자동화",
    kind: "item",
    path: "/tax",
    prefix: "/tax/",
    icon_key: "calculate",
    tone: "green",
    audience: "ALL",
    visible: true,
    badge: { text: "BETA", tone: "purple" },
    children: [],
  },
  {
    key: "insurer_registration",
    label: "보험사 고객등록",
    default_label: "보험사 고객등록",
    kind: "group",
    path: null,
    prefix: "/insurer-registration/",
    icon_key: "smart_toy",
    tone: "blue",
    audience: "ALL",
    visible: true,
    badge: { text: "BETA", tone: "blue" },
    children: [
      {
        key: "insurer_reg_apply",
        label: "고객등록 신청",
        default_label: "고객등록 신청",
        path: "/insurer-registration/apply",
        visible: true,
        badge: null,
      },
      {
        key: "insurer_reg_history",
        label: "고객등록 이력",
        default_label: "고객등록 이력",
        path: "/insurer-registration/history",
        visible: true,
        badge: null,
      },
      {
        key: "insurer_reg_accounts",
        label: "보험사 계정 등록",
        default_label: "보험사 계정 등록",
        path: "/insurer-registration/accounts",
        visible: true,
        badge: null,
      },
    ],
  },
  {
    key: "assistant",
    label: "보조개 AI",
    default_label: "보조개 AI",
    kind: "item",
    path: "/assistant",
    prefix: "/assistant/",
    icon_key: "smart_toy",
    tone: "purple",
    audience: "ALL",
    visible: true,
    badge: { text: "BETA", tone: "purple" },
    children: [],
  },
  {
    key: "requests",
    label: "요청하기",
    default_label: "요청하기",
    kind: "group",
    path: null,
    prefix: "/report-menu/",
    icon_key: "rate_review",
    tone: "purple",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "refund_requests", label: "환불 요청 내역", default_label: "환불 요청 내역", path: "/refund-requests", visible: true, badge: null },
      { key: "document_suggestions", label: "보고서 개선 건의", default_label: "보고서 개선 건의", path: "/document-suggestions", visible: true, badge: null },
    ],
  },
  {
    key: "profile",
    label: "내 정보",
    default_label: "내 정보",
    kind: "group",
    path: null,
    prefix: "/account/",
    icon_key: "account_circle",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "profile_edit", label: "정보수정·결제", default_label: "정보수정·결제", path: "/profile", visible: true, badge: null },
      { key: "my_coins", label: "내꼬막", default_label: "내꼬막", path: "/my-coins", visible: true, badge: null },
    ],
  },
  {
    key: "boards",
    label: "게시판",
    default_label: "게시판",
    kind: "group",
    path: null,
    prefix: "/boards/",
    icon_key: "article",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "boards_notices", label: "공지사항", default_label: "공지사항", path: "/boards/notices", visible: true, badge: null },
      { key: "boards_industry_news", label: "업계소식", default_label: "업계소식", path: "/boards/industry-news", visible: true, badge: null },
    ],
  },
  {
    key: "help",
    label: "도움말 센터",
    default_label: "도움말 센터",
    kind: "group",
    path: null,
    prefix: "/help/",
    icon_key: "help_outline",
    tone: "slate",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [
      { key: "help_faq", label: "FAQ", default_label: "FAQ", path: "/help/faq", visible: true, badge: null },
      { key: "help_contact", label: "AI 고객센터", default_label: "AI 고객센터", path: "/help/contact", visible: true, badge: null },
    ],
  },
  {
    key: "group_manage",
    label: "조직 관리",
    default_label: "조직 관리",
    kind: "item",
    path: "/group",
    prefix: null,
    icon_key: "group",
    tone: "slate",
    audience: "GROUP_LEADER",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "group_password",
    label: "비밀번호 변경",
    default_label: "비밀번호 변경",
    kind: "item",
    path: "/group/change-password",
    prefix: null,
    icon_key: "account_circle",
    tone: "slate",
    audience: "GROUP_MEMBER",
    visible: true,
    badge: null,
    children: [],
  },
  {
    key: "talk_download",
    label: "보조개톡 다운로드",
    default_label: "보조개톡 다운로드",
    kind: "item",
    path: "/talk/download",
    prefix: null,
    icon_key: "download",
    tone: "green",
    audience: "ALL",
    visible: true,
    badge: null,
    children: [],
  },
];

const engine = createMenuEngine(DEFAULT_USER_MENU_ITEMS);

export const LEAF_BY_KEY = engine.LEAF_BY_KEY;
export const mergeUserMenuConfig = engine.mergeMenuConfig;
export const toUserMenuPayload = engine.toMenuPayload;
export const moveMenuNode = engine.moveMenuNode;
export const moveUserMenuNodeWithMeta = engine.moveMenuNodeWithMeta;
export const mergeUserMenusIntoGroup = engine.mergeMenusIntoGroup;
export const dissolveUserCustomGroup = engine.dissolveCustomGroup;
export const promoteChildToTop = engine.promoteChildToTop;
export const hasMenuChanges = engine.hasMenuChanges;

export const POINTS_GATED_MENU_KEYS = new Set([
  "proposal_market_trends",
  "customers",
  "crm_customers",
  "crm_documents",
  "crm_portal",
  "crm_contracts",
  "crm_google_calendar",
  "crm_tasks",
  "kakao_templates",
  "talk_download",
  "kakao_snippets",
  "kakao_signatures",
  "kakao_absence_preset",
  "kakao_design_managers",
  "claims",
  "claims_new",
  "claims_history",
  "insurer_registration",
  "insurer_reg_apply",
  "insurer_reg_history",
  "insurer_reg_accounts",
  "assistant",
  "tax_automation",
]);

export function canUseInsurerRegistration(user) {
  if (!user || user.status !== "ACTIVE" || user.must_change_password) return false;
  if (user.role === "ADMIN") return true;
  if (typeof user.has_points === "boolean") return user.has_points;
  return Number(user.total_points || 0) > 0;
}

export function isChildEligibleForUser(child, user) {
  if (isAndroidWebView && child?.path === "/plans") return false;
  if (!child?.visible) return false;
  if (child.required_permission && !hasAdminPermission(user, child.required_permission)) {
    return false;
  }
  if (child.audience === "ADMIN_ONLY") {
    return user?.role === "ADMIN";
  }
  if (child.audience === "GROUP_LEADER") {
    return user?.group_role === "LEADER";
  }
  if (child.audience === "GROUP_MEMBER") {
    return Boolean(user?.group_id);
  }
  return true;
}

export function isMenuEligibleForUser(item, user) {
  if (isAndroidWebView && item?.path === "/plans") return false;
  if (!item?.visible) return false;
  if (item.required_permission && !hasAdminPermission(user, item.required_permission)) {
    return false;
  }
  if (item.kind === "group" && !(item.children || []).some((child) => isChildEligibleForUser(child, user))) {
    return false;
  }
  if (item.audience === "ADMIN_ONLY") {
    return user?.role === "ADMIN";
  }
  if (item.audience === "GROUP_LEADER") {
    return user?.group_role === "LEADER";
  }
  if (item.audience === "GROUP_MEMBER") {
    return Boolean(user?.group_id);
  }
  return true;
}
