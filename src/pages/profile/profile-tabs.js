export const PROFILE_TABS = [
  { key: "all", label: "전체 보기" },
  { key: "basic", label: "기본 정보 · 알림 설정" },
  { key: "notifications", label: "알림 내역" },
  { key: "portal", label: "1:1 프로필 · 명함" },
  { key: "work", label: "연동 · 업무 설정" },
  { key: "billing", label: "결제 · 추천 · 계정" },
];

const VALID_TAB_KEYS = new Set(PROFILE_TABS.map((tab) => tab.key));

export function resolveProfileTab(search = "") {
  const value = new URLSearchParams(search).get("tab");
  return value && VALID_TAB_KEYS.has(value) ? value : "all";
}

export function isProfileSectionVisible(activeTab, sectionKey) {
  return activeTab === "all" || activeTab === sectionKey;
}
