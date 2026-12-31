export const KNOWLEDGE_DRAWER_EVENT = "bojogae:open-knowledge-drawer";

export const KNOWLEDGE_TOPICS = [
  { key: "ALL", label: "전체", pattern: null },
  { key: "CORE", label: "실손·항암·연금·종신·달러", pattern: /실손|항암|연금|종신|달러/ },
  { key: "DISEASE", label: "후유장해·수술·2대·치매", pattern: /후유장해|수술|뇌혈관|심장|치매/ },
  { key: "LIFE", label: "운전자·태아·치아·펫·청구", pattern: /운전자|일배책|태아|치아|펫|고지의무|청구/ },
  { key: "FIRE", label: "화재·공장·영업장·승강기·약국", pattern: /화재|공장|영업장|재난배상|승강기|약국|특수 사업장|빌딩|특수건물|기계식주차장/ },
  { key: "CASE", label: "실전 사례집", pattern: /사례집|실전 사례|특수건물|기계식주차장/ },
  { key: "CORP", label: "법인·CEO", pattern: /법인|대표자|CEO|상속/ },
];

export function openKnowledgeDrawer({ q = "", topic = "ALL", postId = null } = {}) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent(KNOWLEDGE_DRAWER_EVENT, {
      detail: { q, topic, postId },
    }),
  );
}
