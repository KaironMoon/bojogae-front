export const CUSTOMER_SORTS = {
  created_desc: "최근 등록일순",
  updated_desc: "최근 수정일순",
  created_asc: "과거 등록일순",
  updated_asc: "과거 수정일순",
  name_asc: "이름 가나다순",
  name_desc: "이름 역순",
  rrn_asc: "주민번호순",
  rrn_desc: "주민번호 역순",
  category_asc: "구분순",
  category_desc: "구분 역순",
};

/**
 * Compute the next backend-supported sort key when a customer column header is clicked.
 */
export function nextCustomerSort(currentSort, field) {
  if (field === "updated") {
    return currentSort === "updated_desc" ? "updated_asc" : "updated_desc";
  }
  if (field === "created") {
    return currentSort === "created_desc" ? "created_asc" : "created_desc";
  }
  if (field === "name") {
    return currentSort === "name_asc" ? "name_desc" : "name_asc";
  }
  if (field === "rrn") {
    return currentSort === "rrn_asc" ? "rrn_desc" : "rrn_asc";
  }
  if (field === "category") {
    return currentSort === "category_asc" ? "category_desc" : "category_asc";
  }
  return "created_desc";
}

/**
 * Return active/direction/bidirectional metadata for a sortable customer field.
 */
export function customerSortState(currentSort, field) {
  if (field === "updated") {
    const active = currentSort === "updated_desc" || currentSort === "updated_asc";
    const direction = currentSort === "updated_desc"
      ? "desc"
      : currentSort === "updated_asc"
        ? "asc"
        : null;
    return { active, direction, bidirectional: true };
  }
  if (field === "created") {
    const active = currentSort === "created_desc" || currentSort === "created_asc";
    const direction = currentSort === "created_desc"
      ? "desc"
      : currentSort === "created_asc"
        ? "asc"
        : null;
    return { active, direction, bidirectional: true };
  }
  if (field === "name") {
    const active = currentSort === "name_asc" || currentSort === "name_desc";
    const direction = currentSort === "name_asc"
      ? "asc"
      : currentSort === "name_desc"
        ? "desc"
        : null;
    return { active, direction, bidirectional: true };
  }
  if (field === "rrn") {
    const active = currentSort === "rrn_asc" || currentSort === "rrn_desc";
    const direction = currentSort === "rrn_asc"
      ? "asc"
      : currentSort === "rrn_desc"
        ? "desc"
        : null;
    return { active, direction, bidirectional: true };
  }
  if (field === "category") {
    const active = currentSort === "category_asc" || currentSort === "category_desc";
    const direction = currentSort === "category_asc"
      ? "asc"
      : currentSort === "category_desc"
        ? "desc"
        : null;
    return { active, direction, bidirectional: true };
  }
  return { active: false, direction: null, bidirectional: false };
}

export const GROUP_COLORS = {
  green: "🟢 에메랄드 그린",
  violet: "🟣 로열 바이올렛",
  amber: "🟠 앰버 골드",
  blue: "🔵 트러스트 블루",
  rose: "🔴 코랄 레드",
};

export const GROUP_MEMBER_LIMIT = 10000;
export const GROUP_SPLIT_RECOMMENDED = 300;
export const GROUP_SPLIT_PRESETS = [100, 200, 300, 500];
export const GROUP_SPLIT_MAX_SIZE = 5000;
export const GROUP_SPLIT_MAX_GROUPS = 100;

export function buildSplitPreview(totalCount, chunkSize, prefix) {
  const size = Number(chunkSize);
  const trimmed = (prefix || "").trim();
  if (!Number.isInteger(size) || size < 1 || size > GROUP_SPLIT_MAX_SIZE) {
    return { valid: false, reason: `분할 인원은 1~${GROUP_SPLIT_MAX_SIZE.toLocaleString()}명 사이여야 합니다.`, chunks: [] };
  }
  if (!trimmed) {
    return { valid: false, reason: "분할된 그룹 이름 접두사를 입력해 주세요.", chunks: [] };
  }
  if (totalCount <= size) {
    return {
      valid: false,
      reason: `현재 인원(${totalCount.toLocaleString()}명)이 분할 단위(${size.toLocaleString()}명) 이하라 나눌 필요가 없습니다.`,
      chunks: [],
    };
  }
  const groupCount = Math.ceil(totalCount / size);
  if (groupCount > GROUP_SPLIT_MAX_GROUPS) {
    return {
      valid: false,
      reason: `한 번에 최대 ${GROUP_SPLIT_MAX_GROUPS}개 그룹까지만 나눌 수 있습니다. 분할 인원을 늘려 주세요.`,
      chunks: [],
    };
  }
  const chunks = [];
  for (let index = 0; index < groupCount; index += 1) {
    const start = index * size;
    const count = Math.min(size, totalCount - start);
    const name = `${trimmed} (${index + 1})`;
    if (name.length > 100) {
      return { valid: false, reason: "생성될 그룹 이름이 100자를 초과합니다. 이름 접두사를 줄여 주세요.", chunks: [] };
    }
    chunks.push({ index: index + 1, name, count });
  }
  return { valid: true, reason: "", chunks };
}

export function residentPrefix(value) {
  return typeof value === "string" && /^\d{6}-\d$/.test(value) ? value : "";
}

/**
 * Filter duplicate-alias groups by alias or member customer metadata.
 */
export function filterDuplicateAliasGroups(groups = [], query = "") {
  const keyword = query.trim().toLocaleLowerCase("ko-KR");
  if (!keyword) return groups;
  return groups.filter((group) => {
    if ((group.alias || "").toLocaleLowerCase("ko-KR").includes(keyword)) return true;
    return (group.customers || []).some((customer) =>
      [
        customer.name,
        customer.phone,
        customer.memo,
        customer.region,
        customer.location?.address,
      ].some((value) => (value || "").toLocaleLowerCase("ko-KR").includes(keyword)),
    );
  });
}

/**
 * Suggest distinct <=20-char aliases for duplicate customers, keeping the first customer unchanged.
 */
export function suggestDistinctAliases(alias, customers = [], reservedAliases = []) {
  const base = (alias || "").trim().slice(0, 20);
  if (!base || customers.length < 2) return {};
  const used = new Set(
    [...reservedAliases, base].map((value) => (value || "").trim()).filter(Boolean),
  );
  const suggestions = {};
  customers.forEach((customer, index) => {
    if (index === 0) {
      suggestions[customer.id] = base;
      return;
    }
    let counter = index + 1;
    let candidate = "";
    while (!candidate || used.has(candidate)) {
      const suffix = String(counter);
      const maxBaseLen = Math.max(0, 20 - suffix.length);
      candidate = `${base.slice(0, maxBaseLen)}${suffix}`;
      counter += 1;
    }
    used.add(candidate);
    suggestions[customer.id] = candidate;
  });
  return suggestions;
}
