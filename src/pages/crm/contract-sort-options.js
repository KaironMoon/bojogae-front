export const DEFAULT_CONTRACT_SORT = "establishment_desc";

export const CONTRACT_SORTS = {
  establishment_desc: "성립일 최신순 (기본)",
  establishment_asc: "성립일 오래된순",
  premium_desc: "월 보험료 높은순",
  premium_asc: "월 보험료 낮은순",
  insurer_asc: "보험사 가나다순",
  insurer_desc: "보험사 역순",
  product_asc: "상품명 가나다순",
  product_desc: "상품명 역순",
  insured_asc: "피보험자 가나다순",
  insured_desc: "피보험자 역순",
  created_desc: "최근 등록순",
  created_asc: "과거 등록순",
  updated_desc: "최근 수정순",
  updated_asc: "과거 수정순",
};

export const CONTRACT_SORT_TITLES = {
  establishment: {
    desc: "성립일 최신순 정렬 중 (클릭 시 오래된순)",
    asc: "성립일 오래된순 정렬 중 (클릭 시 최신순)",
    idle: "성립일 최신순으로 정렬",
  },
  premium: {
    desc: "월 보험료 높은순 정렬 중 (클릭 시 낮은순)",
    asc: "월 보험료 낮은순 정렬 중 (클릭 시 높은순)",
    idle: "월 보험료 높은순으로 정렬",
  },
  insurer: {
    asc: "보험사 가나다순 정렬 중 (클릭 시 역순)",
    desc: "보험사 역순 정렬 중 (클릭 시 가나다순)",
    idle: "보험사 가나다순으로 정렬",
  },
  product: {
    asc: "상품명 가나다순 정렬 중 (클릭 시 역순)",
    desc: "상품명 역순 정렬 중 (클릭 시 가나다순)",
    idle: "상품명 가나다순으로 정렬",
  },
  insured: {
    asc: "피보험자 가나다순 정렬 중 (클릭 시 역순)",
    desc: "피보험자 역순 정렬 중 (클릭 시 가나다순)",
    idle: "피보험자 가나다순으로 정렬",
  },
  created: {
    desc: "최근 등록순 정렬 중 (클릭 시 과거 등록순)",
    asc: "과거 등록순 정렬 중 (클릭 시 최근 등록순)",
    idle: "최근 등록순으로 정렬",
  },
  updated: {
    desc: "최근 수정순 정렬 중 (클릭 시 과거 수정순)",
    asc: "과거 수정순 정렬 중 (클릭 시 최근 수정순)",
    idle: "최근 수정순으로 정렬",
  },
};

const FIELD_DEFAULT_DIRECTION = {
  establishment: "desc",
  premium: "desc",
  insurer: "asc",
  product: "asc",
  insured: "asc",
  created: "desc",
  updated: "desc",
};

/**
 * Compute the next backend-supported sort key when a contract sort control is clicked.
 */
export function nextContractSort(currentSort, field) {
  const initial = FIELD_DEFAULT_DIRECTION[field];
  if (!initial) return DEFAULT_CONTRACT_SORT;
  const first = `${field}_${initial}`;
  const second = `${field}_${initial === "desc" ? "asc" : "desc"}`;
  return currentSort === first ? second : first;
}

/**
 * Return active/direction/bidirectional metadata for a sortable contract field.
 */
export function contractSortState(currentSort, field) {
  if (!FIELD_DEFAULT_DIRECTION[field]) {
    return { active: false, direction: null, bidirectional: false };
  }
  const descKey = `${field}_desc`;
  const ascKey = `${field}_asc`;
  const active = currentSort === descKey || currentSort === ascKey;
  const direction = currentSort === descKey
    ? "desc"
    : currentSort === ascKey
      ? "asc"
      : null;
  return { active, direction, bidirectional: true };
}
