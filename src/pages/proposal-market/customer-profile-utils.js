const CURRENT_YEAR = new Date().getFullYear();

export const CHRONIC_META = {
  htn: {
    key: "htn",
    label: "고혈압",
    matchRe: /고혈압|혈압|I10/i,
    pureRe: /^(?:본태성\s*)?고혈압(?:\s*(?:투약\s*중|투약|약물|경구약|약|복용))?$/i,
  },
  hld: {
    key: "hld",
    label: "고지혈증",
    matchRe: /고지혈|이상지질|콜레스테롤|E78/i,
    pureRe: /^(?:고지혈증?|이상지질혈증?)(?:\s*(?:투약\s*중|투약|약물|경구약|약|복용))?$/i,
  },
  dm: {
    key: "dm",
    label: "당뇨",
    matchRe: /당뇨|인슐린|E10|E11/i,
    pureRe: /^(?:2형\s*)?당뇨(?:병)?(?:\s*(?:투약\s*중|투약|경구약|약))?$/i,
  },
};

export const JARGON_GLOSSARY = {
  비통치: "비급여 암 통합치료비의 줄임말입니다. 비급여 항암·표적·면역·로봇수술 등을 연간 한도 내에서 통합 보장합니다.",
  순통치: "순환계 통합치료비의 줄임말입니다. 뇌혈관·심장질환의 수술·혈전용해·중환자실 등을 연간 한도로 묶어 보장합니다.",
  간병풀세트: "일반병원·요양병원 간병인 사용일당과 간호·간병통합서비스를 함께 구성한 기준 세트(일반 15만·요양 5만·간호간병 7만)입니다.",
  고당지: "고혈압·당뇨·고지혈증 3대 만성질환을 뜻합니다. 3종 미보유 시 간편심사에서 10~20% 추가 할인 상품이 유리합니다.",
  분리심사: "과거 병력이 있어도 전체 가입을 거절하지 않고, 해당 부위만 부담보하거나 암·뇌·심 등 다른 담보를 정상 인수하는 심사 방식입니다.",
  보통구간: "비교 표본을 가격 순으로 세웠을 때 하위 25% ~ 상위 75%에 해당하는 중간 절반의 실제 설계 시세 범위입니다.",
  가성비우위: "동일 조건 내에서 월보험료 경쟁력(52%), 최대 보장한도(48%), 인수 유리도 및 표본 안정성을 종합한 균형 점수 1위입니다.",
  인수조건우위: "입력하신 병력 기준으로 예외인수·분리심사·고당지 할인 등 가입 문턱이 가장 낮고 유리한 보험사입니다.",
  간편3N5: "3개월 내 의사소견 / N년 내 입원·수술 / 5년 내 중대질환(암·뇌·심 등) 여부만 묻는 유병자 간편심사(예: 3.3.5 = 3년 내 입원·수술 없음)입니다.",
  무해지: "납입 중 해지 시 환급금이 없는 대신 표준형 대비 보험료가 20~30% 저렴한 실속형 구조(해약환급금 미지급형)입니다.",
  표본신뢰도: "동일 조건의 실제 제안서 건수입니다. 10건 이상은 '안정', 3~9건은 '초기 참고', 3건 미만은 '소수 참고'로 표시됩니다.",
};

export const QUICK_SCENARIO_PRESETS = [
  {
    id: "senior_caregiver",
    label: "60대 유병자 간병",
    desc: "1965년생 · 여성 · 3년 전 어깨 수술",
    birthYear: "1965",
    gender: "F",
    category: "CAREGIVER",
    renewal: "NON_RENEWAL",
    maturity: "100Y",
    refund: "NO_REFUND",
    chronicFlags: { htn: false, hld: false, dm: false },
    histories: [
      {
        condition_name: "어깨 수술",
        months_ago: 36,
        had_surgery: true,
        had_hospitalization: false,
        ongoing_medication: false,
      },
    ],
  },
  {
    id: "adult_cancer_non_reimb",
    label: "40대 표준체 비통치",
    desc: "1983년생 · 남성 · 무병력",
    birthYear: "1983",
    gender: "M",
    category: "CANCER_NON_REIMBURSED_TX",
    renewal: "NON_RENEWAL",
    maturity: "100Y",
    refund: "NO_REFUND",
    chronicFlags: { htn: false, hld: false, dm: false },
    histories: [],
  },
  {
    id: "mid_chronic_circ",
    label: "50대 고·당·지 순통치",
    desc: "1974년생 · 여성 · 고혈압·고지혈증",
    birthYear: "1974",
    gender: "F",
    category: "CIRCULATORY_TX",
    renewal: "NON_RENEWAL",
    maturity: "100Y",
    refund: "NO_REFUND",
    chronicFlags: { htn: true, hld: true, dm: false },
    histories: [],
  },
];

export const RIDER_FEATURE_TAG_MAP = {
  CAREGIVER_FULLSET: [
    "CARE_STEP_UP",
    "CARE_NURSING_HOSP",
    "CARE_NURSING_EXCL",
    "CARE_FAMILY_ALLOWED",
    "CARE_PAYBACK",
    "NO_EXEMPT_REDUCE",
    "WAIVER_INCLUDED",
  ],
  CAREGIVER_DAILY: [
    "CARE_STEP_UP",
    "CARE_NURSING_HOSP",
    "CARE_NURSING_EXCL",
    "CARE_FAMILY_ALLOWED",
    "CARE_PAYBACK",
    "NO_EXEMPT_REDUCE",
    "WAIVER_INCLUDED",
  ],
  CAREGIVER_YOYANG: [
    "CARE_STEP_UP",
    "CARE_NURSING_HOSP",
    "CARE_FAMILY_ALLOWED",
    "CARE_PAYBACK",
    "NO_EXEMPT_REDUCE",
  ],
  CAREGIVER_EXT_365: [
    "CARE_STEP_UP",
    "CARE_NURSING_HOSP",
    "CARE_NURSING_EXCL",
    "CARE_FAMILY_ALLOWED",
    "WAIVER_INCLUDED",
  ],
  NURSING_CARE: [
    "CARE_STEP_UP",
    "CARE_FAMILY_ALLOWED",
    "CARE_PAYBACK",
    "NO_EXEMPT_REDUCE",
    "WAIVER_INCLUDED",
  ],
  CANCER_NON_REIMBURSED: [
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
    "NO_ACCIDENT_CONV",
  ],
  CANCER_NON_REIMBURSED_FIXED: [
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
    "NO_ACCIDENT_CONV",
  ],
  CANCER_HEAVY_ION: [
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
  ],
  CANCER_TARGETED_DRUG: [
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
  ],
  CANCER_INTEGRATED: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  CANCER_DIAG: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  CANCER_RECURRENCE: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV"],
  SIMILAR_CANCER: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV"],
  CANCER_MAJOR_TX: ["CANCER_MATURITY_RESET", "CANCER_TERM_LIMITED", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  CANCER_ROBOT_SURGERY: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  CANCER_SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  CIRCULATORY_TX: [
    "CIRC_BROAD_ALL",
    "CIRC_2MAJOR_ONLY",
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
  ],
  CIRCULATORY_MAJOR_TX: [
    "CIRC_BROAD_ALL",
    "CIRC_2MAJOR_ONLY",
    "CANCER_MATURITY_RESET",
    "CANCER_TERM_LIMITED",
    "WAIVER_INCLUDED",
    "NO_EXEMPT_REDUCE",
  ],
  BRAIN_VASCULAR: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  ISCHEMIC_HEART: ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV", "CARE_PAYBACK"],
  CIRCULATORY_SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DISEASE_SURGERY_KIND: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DISEASE_SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DISEASE_SURGERY_MAJOR: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  N_DISEASE_SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  INJURY_SURGERY_KIND: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  INJURY_SURGERY: ["SURG_EVERY_TIME", "SURG_ONCE_PER_YEAR", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  LTC_MONTHLY_CARE: ["LTC_COGNITIVE_INCL", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "CARE_PAYBACK"],
  LONG_TERM_CARE: ["LTC_COGNITIVE_INCL", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "CARE_PAYBACK"],
  DEMENTIA_DIAG: ["LTC_COGNITIVE_INCL", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DEMENTIA_DRUG: ["LTC_COGNITIVE_INCL", "WAIVER_INCLUDED", "NO_EXEMPT_REDUCE"],
  DRIVER_FINE: ["DRIVER_LAWYER_IN_KIND", "DRIVER_POLICE_INV", "DRIVER_NON_BOARDING", "DRIVER_6W_INCL", "WAIVER_INCLUDED"],
  DRIVER_LAWYER: ["DRIVER_LAWYER_IN_KIND", "DRIVER_POLICE_INV", "DRIVER_NON_BOARDING", "DRIVER_6W_INCL", "WAIVER_INCLUDED"],
  DRIVER_SETTLEMENT: ["DRIVER_LAWYER_IN_KIND", "DRIVER_POLICE_INV", "DRIVER_NON_BOARDING", "DRIVER_6W_INCL", "WAIVER_INCLUDED"],
  DRIVER_INJURY: ["DRIVER_LAWYER_IN_KIND", "DRIVER_POLICE_INV", "DRIVER_NON_BOARDING", "DRIVER_6W_INCL", "WAIVER_INCLUDED"],
};

export function getFilterableTagsForRider(riderCode, allTags = []) {
  const pool = Array.isArray(allTags) ? allTags : [];
  if (!pool.length) return [];
  const allowed = RIDER_FEATURE_TAG_MAP[riderCode];
  if (!allowed) {
    return pool.filter((t) => ["WAIVER_INCLUDED", "NO_EXEMPT_REDUCE", "NO_ACCIDENT_CONV"].includes(t.code));
  }
  const allowedSet = new Set(allowed);
  return pool.filter((t) => allowedSet.has(t.code));
}

export function ageToAgeBand(age) {
  if (age == null || !Number.isFinite(Number(age))) return "ALL";
  const n = Number(age);
  if (n < 20) return "UNDER_20";
  if (n < 30) return "20S";
  if (n < 40) return "30S";
  if (n < 50) return "40S";
  if (n < 60) return "50S";
  if (n < 70) return "60S";
  return "70_PLUS";
}

export function ageBandToLabel(code) {
  return (
    {
      ALL: "전체 성인",
      UNDER_20: "20세 미만",
      "20S": "20대",
      "30S": "30대",
      "40S": "40대",
      "50S": "50대",
      "60S": "60대",
      "70_PLUS": "70세 이상",
    }[code] || code
  );
}

export function parseBirthAndGender(customer = {}) {
  let birthYear = null;
  let gender = "ALL";

  const rawGender = String(customer.gender || "").trim().toUpperCase();
  if (rawGender === "MALE" || rawGender === "M" || rawGender === "남" || rawGender === "남성") {
    gender = "M";
  } else if (rawGender === "FEMALE" || rawGender === "F" || rawGender === "여" || rawGender === "여성") {
    gender = "F";
  }

  const birthDate = String(customer.birth_date || "").trim();
  const bdMatch = birthDate.match(/^(\d{4})[-./](\d{1,2})[-./](\d{1,2})/);
  if (bdMatch) {
    const y = Number(bdMatch[1]);
    if (y >= 1920 && y <= CURRENT_YEAR) {
      birthYear = y;
    }
  }

  const rrn = String(customer.resident_number || "").replace(/\s+/g, "");
  const rrnMatch = rrn.match(/^(\d{2})(\d{2})(\d{2})(?:-?([1-9]))?/);
  if (rrnMatch) {
    const yy = Number(rrnMatch[1]);
    const gDigit = rrnMatch[4] || "";
    if (!birthYear) {
      if (["1", "2", "5", "6"].includes(gDigit)) {
        birthYear = 1900 + yy;
      } else if (["3", "4", "7", "8"].includes(gDigit)) {
        birthYear = 2000 + yy;
      } else {
        birthYear = yy <= CURRENT_YEAR % 100 ? 2000 + yy : 1900 + yy;
      }
      if (birthYear < 1920 || birthYear > CURRENT_YEAR) {
        birthYear = null;
      }
    }
    if (gender === "ALL" && gDigit) {
      gender = ["1", "3", "5", "7", "9"].includes(gDigit) ? "M" : "F";
    }
  }

  if (!birthYear && customer.birth_display) {
    const dispMatch = String(customer.birth_display).match(/(19\d{2}|20\d{2})/);
    if (dispMatch) {
      const y = Number(dispMatch[1]);
      if (y >= 1920 && y <= CURRENT_YEAR) birthYear = y;
    }
  }

  const age = birthYear ? Math.max(0, Math.min(120, CURRENT_YEAR - birthYear)) : null;
  const ageBand = age !== null ? ageToAgeBand(age) : "ALL";
  return { birthYear, age, ageBand, gender };
}

const DATE_TOKEN_RE = /(\d{4})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})\s*일?/g;
const DATE_RANGE_SHORT_END_RE =
  /(\d{4})[.\-/년]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})\s*일?\s*[~\-–—]\s*(\d{1,2})[.\-/월]\s*(\d{1,2})\s*일?(?!\d)/;
const DATE_RANGE_REMOVE_RE =
  /\d{4}[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}\s*일?(?:\s*[~\-–—]\s*(?:\d{4}[.\-/년]\s*)?\d{1,2}[.\-/월]\s*\d{1,2}\s*일?)?(?:\s*\(\s*\d+\s*일(?:간)?\s*\))?/g;
const DATE_ONLY_LINE_RE =
  /^\d{4}[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}\s*일?(?:\s*[~\-–—]\s*(?:\d{4}[.\-/년]\s*)?\d{1,2}[.\-/월]\s*\d{1,2}\s*일?)?(?:\s*\(\s*\d+\s*일(?:간)?\s*\))?$/;
const KCD_ONLY_LINE_RE =
  /^(?:(?:KCD|유추|상병\s*코드|질병\s*코드)\s*[:#]?\s*)?[A-Z]\d{2}(?:\.\d{1,2})?(?:\s*[·,/]\s*(?:(?:KCD|유추)\s*)?[A-Z]\d{2}(?:\.\d{1,2})?)*$/i;
const KCD_LABELED_RE = /\b(?:KCD|유추|상병\s*코드|질병\s*코드)\s*[:#]?\s*([A-Z]\d{2}(?:\.\d{1,2})?)/i;
const KCD_BARE_RE = /\b([A-Z]\d{2}(?:\.\d{1,2})?)\b/;
const NOISE_LINE_RE =
  /^(?:(?:병력|기왕력)\s*(?:전혀\s*)?없음|무병력|특이\s*사항\s*없음|건강함|없음|\d+\s*년\s*내\s*(?:입원|수술|통원).*(?:총\s*\d+\s*회|누적\s*\d+\s*일).*|\[.*\]|[가-힣\s]+:)$/;
const PAREN_CONT_LINE_RE = /^\(.+\)$/;

function toValidDate(year, month, day) {
  const y = Number(year);
  const m = Number(month);
  const d = Number(day);
  if (!Number.isInteger(y) || !Number.isInteger(m) || !Number.isInteger(d)) return null;
  if (y < 1970 || y > CURRENT_YEAR + 1 || m < 1 || m > 12 || d < 1 || d > 31) return null;
  const dt = new Date(y, m - 1, d);
  if (dt.getFullYear() !== y || dt.getMonth() !== m - 1 || dt.getDate() !== d) return null;
  return dt;
}

function monthsBetween(fromDate, refDate) {
  const msPerDay = 86_400_000;
  const diffDays = (refDate.getTime() - fromDate.getTime()) / msPerDay;
  return Math.max(0, Math.min(600, Math.round(diffDays / 30.4375)));
}

export function parseElapsedMonths(text, refDate = new Date()) {
  const s = String(text || "");

  // 1a) Short-end date range inheriting start year (e.g. "2024.07.31 ~ 08.02 (3일간)")
  const shortRange = s.match(DATE_RANGE_SHORT_END_RE);
  if (shortRange) {
    const startYear = Number(shortRange[1]);
    const startMonth = Number(shortRange[2]);
    const endMonth = Number(shortRange[4]);
    const endDay = Number(shortRange[5]);
    const endYear = endMonth < startMonth ? startYear + 1 : startYear;
    const endDt = toValidDate(endYear, endMonth, endDay);
    if (endDt) return monthsBetween(endDt, refDate);
  }

  // 1b) Full date or full date range (e.g. "2026.02.21 ~ 2026.03.03 (11일간)" -> use end date)
  const fullDates = [];
  for (const m of s.matchAll(DATE_TOKEN_RE)) {
    const dt = toValidDate(m[1], m[2], m[3]);
    if (dt) fullDates.push(dt);
  }
  if (fullDates.length > 0) {
    const latest = fullDates[fullDates.length - 1];
    return monthsBetween(latest, refDate);
  }

  // 2) Relative weeks / months / years (e.g. "6개월 전", "3년 전", "2주 전", "2년전에")
  const weekAgo = s.match(/(\d+)\s*주\s*전/);
  if (weekAgo) {
    return 0;
  }
  const monthsAgo = s.match(/(\d+)\s*개월\s*전?/);
  if (monthsAgo) {
    const m = Number(monthsAgo[1]);
    if (Number.isFinite(m) && m >= 0 && m <= 600) return m;
  }
  const yearAgo = s.match(/(\d+(?:\.\d+)?)\s*년\s*(?:전|복용|투약|째)/);
  if (yearAgo) {
    const yrs = Number(yearAgo[1]);
    if (Number.isFinite(yrs) && yrs >= 0 && yrs <= 40) {
      return Math.round(yrs * 12);
    }
  }

  // 3) Year + month (e.g. "2024.05", "2024-05", "2024년 5월")
  const ymMatch = s.match(/(19\d{2}|20\d{2})\s*[.\-/년]\s*(\d{1,2})\s*월?(?!\d)/);
  if (ymMatch) {
    const dt = toValidDate(ymMatch[1], ymMatch[2], 15);
    if (dt) return monthsBetween(dt, refDate);
  }

  // 4) Absolute year only (e.g. "2023년")
  const absYear = s.match(/(19\d{2}|20\d{2})\s*년/);
  if (absYear) {
    const dt = toValidDate(absYear[1], 6, 15);
    if (dt) return monthsBetween(dt, refDate);
  }

  return "";
}

function isMultiDayHospitalStay(line) {
  const stayMatch = line.match(/\(\s*(\d+)\s*일(?:간)?\s*\)/);
  if (stayMatch && Number(stayMatch[1]) >= 2) return true;
  if (DATE_RANGE_SHORT_END_RE.test(line)) return true;
  const fullDates = [];
  for (const m of line.matchAll(DATE_TOKEN_RE)) {
    const dt = toValidDate(m[1], m[2], m[3]);
    if (dt) fullDates.push(dt);
  }
  if (fullDates.length >= 2) {
    const diffMs = Math.abs(fullDates[fullDates.length - 1].getTime() - fullDates[0].getTime());
    if (diffMs >= 86_400_000) return true;
  }
  return false;
}

function isChronicOnlyClause(text) {
  const stripped = String(text || "")
    .replace(/^\d+(?:\.\d+)?\s*년\s*전(?:부터)?\s*/, "")
    .replace(/\d+(?:\.\d+)?\s*년\s*(?:복용|투약|전)?/g, "")
    .replace(/(?:고혈압|혈압|고지혈증?|이상지질혈증?|당뇨병?|당뇨)/g, "")
    .replace(/(?:및|과|와|또는|약|약물|경구약|복용|투약|처방|중|치료|관리|진단|으로|부터|·|,|\s)+/g, "")
    .trim();
  return stripped.length === 0 && /(고혈압|혈압|고지혈|이상지질|당뇨)/.test(String(text || ""));
}

function extractFirstKcd(text) {
  const m = String(text || "").match(KCD_LABELED_RE) || String(text || "").match(KCD_BARE_RE);
  return m ? m[1].toUpperCase() : "";
}

function stripToConditionName(text) {
  return String(text || "")
    .replace(DATE_RANGE_REMOVE_RE, " ")
    .replace(/\b(?:KCD|유추|상병\s*코드|질병\s*코드)\s*[:#]?\s*[A-Z]\d{2}(?:\.\d{1,2})?(?:\s*[·,/]\s*[A-Z]\d{2}(?:\.\d{1,2})?)*/gi, " ")
    .replace(/\b[A-Z]\d{2}\.\d{1,2}\b/g, " ")
    .replace(/\(\s*\d+\s*일(?:간)?\s*\)/g, " ")
    .replace(/\(?(?:19\d{2}|20\d{2})\s*[.\-/년]\s*(?:\d{1,2}\s*[.\-/월]?)?\)?/g, " ")
    .replace(/\(?\d+(?:\.\d+)?\s*년\s*전(?:부터|에)?\)?/g, " ")
    .replace(/\(?\d+\s*개월\s*전(?:부터|에)?\)?/g, " ")
    .replace(/\(?\d+\s*주\s*전(?:부터|에)?\)?/g, " ")
    .replace(/\s*[·|]\s*/g, " ")
    .replace(/^[,\s:/-]+|[,\s:/.-]+$/g, "")
    .replace(/\s+/g, " ")
    .trim();
}

function groupMedicalHistoryLines(rawLines) {
  const records = [];
  let pending = null;

  const commitPending = () => {
    if (pending && (pending.bodyParts.length > 0)) {
      records.push(pending);
    }
    pending = null;
  };

  for (const line of rawLines) {
    if (NOISE_LINE_RE.test(line)) {
      continue;
    }

    if (DATE_ONLY_LINE_RE.test(line)) {
      commitPending();
      pending = { dateParts: [line], kcdParts: [], bodyParts: [] };
      continue;
    }

    if (KCD_ONLY_LINE_RE.test(line)) {
      if (pending) {
        pending.kcdParts.push(line);
      } else if (records.length > 0 && records[records.length - 1].kcdParts.length === 0) {
        records[records.length - 1].kcdParts.push(line);
      } else {
        pending = { dateParts: [], kcdParts: [line], bodyParts: [] };
      }
      continue;
    }

    if (PAREN_CONT_LINE_RE.test(line)) {
      if (pending) {
        pending.bodyParts.push(line);
      } else if (records.length > 0) {
        records[records.length - 1].bodyParts.push(line);
      }
      continue;
    }

    const hasInlineDate = /\d{4}[.\-/년]\s*\d{1,2}[.\-/월]\s*\d{1,2}/.test(line);
    if (hasInlineDate) {
      commitPending();
      const kcd = extractFirstKcd(line);
      records.push({
        dateParts: [line],
        kcdParts: kcd ? [kcd] : [],
        bodyParts: [line],
      });
      continue;
    }

    // BODY_ONLY line
    if (pending) {
      pending.bodyParts.push(line);
      records.push(pending);
      pending = null;
      continue;
    }

    // Standalone free-text line: split sentence/comma clauses
    const clauses = line
      .split(/(?<=[.!?])\s+|[,;]+/)
      .map((t) => t.replace(/[.!?]+$/, "").trim())
      .filter((t) => t.length >= 2);
    for (const clause of clauses) {
      if (NOISE_LINE_RE.test(clause)) continue;
      const kcd = extractFirstKcd(clause);
      records.push({
        dateParts: [clause],
        kcdParts: kcd ? [kcd] : [],
        bodyParts: [clause],
      });
    }
  }

  commitPending();
  return records;
}

export function parseMedicalHistoryText(rawText, refDate = new Date()) {
  const text = String(rawText || "").trim();
  if (!text) return [];

  const rawLines = text
    .split(/\r?\n+/)
    .map((line) => line.replace(/^(?:[-•*]+\s*|\d{1,2}[.)]\s+)/, "").trim())
    .filter((line) => line.length >= 2);

  const grouped = groupMedicalHistoryLines(rawLines);
  const items = [];
  const seen = new Set();

  for (const rec of grouped) {
    const dateCorpus = rec.dateParts.join(" ");
    const kcdCorpus = rec.kcdParts.join(" ");
    const bodyCorpus = rec.bodyParts.join(" ").trim();
    const fullCorpus = [dateCorpus, kcdCorpus, bodyCorpus].filter(Boolean).join(" ");

    if (!bodyCorpus) continue;
    if (isChronicOnlyClause(bodyCorpus)) continue;

    const kcdCode = extractFirstKcd(kcdCorpus || fullCorpus);
    const monthsAgo = parseElapsedMonths(dateCorpus || fullCorpus, refDate);
    const cleanedName = stripToConditionName(bodyCorpus);
    const condName = (cleanedName || kcdCode || bodyCorpus).slice(0, 100);
    if (!condName || DATE_ONLY_LINE_RE.test(condName) || KCD_ONLY_LINE_RE.test(condName)) {
      continue;
    }

    const dedupKey = `${condName}::${kcdCode}::${monthsAgo}`;
    if (seen.has(dedupKey)) continue;
    seen.add(dedupKey);

    items.push({
      condition_name: condName,
      kcd_code: kcdCode,
      months_ago: monthsAgo,
      had_surgery: /수술|절제술|제거술|쇄석술|봉합술|성형술|제거|절제|시술|복강경|관절경|내시경하|생검|처치|삽입|이식|용종|스텐트|색전술/.test(fullCorpus),
      had_hospitalization: /입원|응급실|중환자실/.test(fullCorpus) || isMultiDayHospitalStay(fullCorpus),
      ongoing_medication: /투약|복용|처방|약물|약\s*중|인슐린|지속\s*치료/.test(fullCorpus),
    });
  }

  // Sort most recent first; unknown elapsed months at the end
  items.sort((a, b) => {
    const aKnown = a.months_ago !== "" && a.months_ago != null;
    const bKnown = b.months_ago !== "" && b.months_ago != null;
    if (aKnown && bKnown) return Number(a.months_ago) - Number(b.months_ago);
    if (aKnown) return -1;
    if (bKnown) return 1;
    return 0;
  });

  return items.slice(0, 15);
}

function suggestThemesFromContracts({ activeContracts = [], age = null }) {
  const corpus = activeContracts
    .map((c) => `${c.product_name || ""} ${c.insurer_name || ""} ${c.coverage_note || ""} ${c.memo || ""}`)
    .join(" ");

  const hasCancer = /암|비통치|비특치|중입자|표적/.test(corpus);
  const hasCirc = /순환|순통치|뇌|심장|심혈관|뇌혈관|허혈/.test(corpus);
  const hasCare = /간병|간호간병/.test(corpus);
  const hasDementia = /치매|장기요양|재가/.test(corpus);
  const hasDriver = /운전자|교통사고/.test(corpus);
  const hasIndemnity = /실손|실비/.test(corpus);

  const suggestions = [];
  if (age != null && age >= 50 && !hasCare) {
    suggestions.push({ code: "CAREGIVER", label: "간병인 미보유 점검" });
  }
  if (!hasCancer) {
    suggestions.push({ code: "CANCER_NON_REIMBURSED_TX", label: "비급여 암 통합치료 점검" });
  }
  if (!hasCirc) {
    suggestions.push({ code: "CIRCULATORY_TX", label: "순환계 통합치료 점검" });
  }
  if (age != null && age >= 55 && !hasDementia) {
    suggestions.push({ code: "DEMENTIA_LTC", label: "치매·재가급여 점검" });
  }
  if (!hasDriver && age != null && age >= 25 && age <= 70) {
    suggestions.push({ code: "DRIVER_LIABILITY", label: "운전자보험 점검" });
  }
  if (!hasIndemnity && age != null && age < 65 && suggestions.length < 3) {
    suggestions.push({ code: "INDEMNITY", label: "실손의료비 점검" });
  }
  if (suggestions.length === 0) {
    suggestions.push({ code: "CAREGIVER", label: "간병인 시세 점검" });
    suggestions.push({ code: "CANCER_NON_REIMBURSED_TX", label: "암 통합치료 비교" });
  }
  return suggestions.slice(0, 3);
}

export function extractCustomerTrendProfile(customerDetail) {
  if (!customerDetail || !customerDetail.id) return null;
  const { birthYear, age, ageBand, gender } = parseBirthAndGender(customerDetail);

  const rawMeds = customerDetail.medical_medications || {};
  let rawHistory = String(customerDetail.medical_history || "").trim();
  const logs = Array.isArray(customerDetail.medical_history_logs) ? customerDetail.medical_history_logs : [];
  if (!rawHistory && logs.length > 0 && logs[0]?.medical_history) {
    rawHistory = String(logs[0].medical_history).trim();
  }

  const chronicFlags = {
    htn: Boolean(rawMeds.hypertension || CHRONIC_META.htn.matchRe.test(rawHistory)),
    hld: Boolean(rawMeds.hyperlipidemia || CHRONIC_META.hld.matchRe.test(rawHistory)),
    dm: Boolean(rawMeds.diabetes || CHRONIC_META.dm.matchRe.test(rawHistory)),
  };

  const medicalHistories = parseMedicalHistoryText(rawHistory);

  const contractItems = Array.isArray(customerDetail.contracts?.items)
    ? customerDetail.contracts.items
    : Array.isArray(customerDetail.contracts)
      ? customerDetail.contracts
      : [];
  const activeContracts = contractItems.filter(
    (c) => !c?.archived && (!c?.maintenance || c.maintenance === "ACTIVE"),
  );
  const insurerNames = Array.from(
    new Set(activeContracts.map((c) => String(c.insurer_name || "").trim()).filter(Boolean)),
  );
  const monthlyTotalRaw = Number(customerDetail.premium_summary?.monthly_known || 0);
  const monthlyTotal = Number.isFinite(monthlyTotalRaw) && monthlyTotalRaw > 0 ? Math.round(monthlyTotalRaw) : null;

  const suggestedThemes = suggestThemesFromContracts({ activeContracts, age });
  const chronicLabels = Object.values(CHRONIC_META)
    .filter((m) => chronicFlags[m.key])
    .map((m) => m.label);

  return {
    id: customerDetail.id,
    name: String(customerDetail.name || "고객").trim(),
    alias: String(customerDetail.alias || "").trim(),
    phone: String(customerDetail.phone || "").trim(),
    occupation: String(customerDetail.occupation || "").trim(),
    birthYear,
    age,
    ageBand,
    ageBandLabel: ageBandToLabel(ageBand),
    gender,
    genderLabel: gender === "F" ? "여성" : gender === "M" ? "남성" : "성별 미상",
    chronicFlags,
    chronicLabels,
    medicalHistories,
    rawMedicalHistory: rawHistory,
    contractsSummary: {
      activeCount: activeContracts.length,
      insurerNames: insurerNames.slice(0, 4),
      monthlyTotal,
      suggestedThemes,
    },
  };
}

function fmtWon(v) {
  if (v == null || !Number.isFinite(Number(v))) return "-";
  return `${Math.round(Number(v)).toLocaleString("ko-KR")}원`;
}

function fmtBenefit(v) {
  if (v == null || !Number.isFinite(Number(v))) return "-";
  const num = Number(v);
  if (num >= 100_000_000) {
    const eok = num / 100_000_000;
    return `${Number.isInteger(eok) ? eok : eok.toFixed(1)}억 원`;
  }
  if (num >= 10_000) {
    const man = Math.round(num / 10_000);
    return `${man.toLocaleString("ko-KR")}만 원`;
  }
  return `${Math.round(num).toLocaleString("ko-KR")}원`;
}

export function buildCustomerShareText({
  customerProfile = null,
  themeLabel = "",
  conditionLine = "",
  uwStrategyLine = "",
  topRows = [],
  checkpoints = [],
}) {
  const greetingName = customerProfile?.name ? `${customerProfile.name}님` : "고객님";
  const lines = [
    `[${greetingName} 맞춤 ${themeLabel || "보험"} 시세 비교 요약]`,
    "",
  ];
  if (conditionLine) {
    lines.push(`• 비교 기준: ${conditionLine}`);
  }
  if (uwStrategyLine) {
    lines.push(`• 추천 가입 방향: ${uwStrategyLine}`);
  }
  if (topRows.length > 0) {
    lines.push("");
    lines.push("■ 최근 현장 설계 상위 비교 (참고용)");
    topRows.slice(0, 3).forEach((row, idx) => {
      const priceText = row.price != null ? `월 약 ${fmtWon(row.price)}` : "보험료 별도 확인";
      const covText = row.benefit ? ` · ${row.benefit}` : "";
      const noteText = row.note ? ` (${row.note})` : "";
      lines.push(`${idx + 1}. ${row.insurer}: ${priceText}${covText}${noteText}`);
    });
  }
  if (checkpoints.length > 0) {
    lines.push("");
    lines.push("■ 가입 전 함께 확인하면 좋은 포인트");
    checkpoints.slice(0, 2).forEach((cp) => {
      lines.push(`- ${cp}`);
    });
  }
  lines.push("");
  lines.push("※ 최근 익명 제안서 기반 참고 시세이며, 실제 청약 시점의 보험료·심사 결과·약관 조건은 달라질 수 있습니다.");
  return lines.join("\n");
}

export function buildAssistantBriefingPrompt({
  customerProfile = null,
  themeLabel = "",
  conditionLine = "",
  uwStrategyLine = "",
  topRows = [],
}) {
  const nameText = customerProfile?.name
    ? `${customerProfile.name} 고객(${conditionLine})`
    : `다음 조건 고객(${conditionLine})`;
  const rowsText = topRows
    .slice(0, 3)
    .map((r, i) => `${i + 1}) ${r.insurer}: ${r.price != null ? `월 ${fmtWon(r.price)}` : "미상"} / ${r.benefit || "-"}${r.note ? ` (${r.note})` : ""}`)
    .join("\n");
  return [
    `${nameText}에게 '${themeLabel}' 상담을 진행하려고 합니다.`,
    uwStrategyLine ? `심사 방향: ${uwStrategyLine}` : "",
    rowsText ? `최근 시세 비교 결과:\n${rowsText}` : "",
    "",
    "위 내용을 바탕으로 ① 고객에게 쉽게 읽어줄 30초 카카오톡 브리핑 멘트 ② 왜 이 순서로 비교하는지 한 줄 설명 ③ 고객이 가장 많이 묻는 예상 질문 2가지와 답변을 작성해줘.",
  ]
    .filter((v) => v !== null && v !== undefined)
    .join("\n");
}

export function buildShareRowsFromItems(items = [], { isFullset = false, isRiderBench = false } = {}) {
  return (items || []).slice(0, 3).map((item) => {
    const price = isRiderBench
      ? item.median_unit_premium_per_10m
      : isFullset
        ? item.median_bundle_premium_krw
        : item.standard_bundle_premium ?? item.median_theme_premium_krw ?? item.median_monthly_premium;
    const benefitRaw = isRiderBench
      ? item.max_coverage_amount_krw
      : isFullset
        ? item.max_general_payout_krw
        : item.max_theme_coverage_krw;
    const benefit = benefitRaw != null
      ? isFullset
        ? `최대 ${fmtBenefit(benefitRaw)} (${item.days_365_supported ? "365일" : "180일"})`
        : `최대 ${fmtBenefit(benefitRaw)}`
      : "";
    const note = (item.structural_features || []).slice(0, 2).map((f) => f.label).join("·");
    return {
      insurer: item.insurer_name,
      price,
      benefit,
      note,
    };
  });
}

function wrapCanvasText(ctx, text, maxWidth) {
  const words = String(text || "").split(/\s+/);
  const lines = [];
  let line = "";
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (ctx.measureText(test).width > maxWidth && line) {
      lines.push(line);
      line = w;
    } else {
      line = test;
    }
  }
  if (line) lines.push(line);
  return lines;
}

export function downloadSummaryCardPng({
  title = "맞춤 보험 시세 비교 요약",
  subtitle = "",
  summaryLine = "",
  rows = [],
  footnote = "익명 제안서 기반 참고 시세이며, 실제 청약 시점 보험료·심사·약관 조건과 다를 수 있습니다.",
  filename = "보조개_시세비교_요약.png",
}) {
  const width = 1080;
  const rowCount = Math.min(4, rows.length);
  const height = 430 + rowCount * 116 + 110;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) return false;

  // Background
  const bg = ctx.createLinearGradient(0, 0, 0, height);
  bg.addColorStop(0, "#F0F9FF");
  bg.addColorStop(0.28, "#FFFFFF");
  bg.addColorStop(1, "#F8FAFC");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Header accent bar
  ctx.fillStyle = "#059669";
  ctx.fillRect(0, 0, width, 12);

  // Brand tag
  ctx.fillStyle = "#047857";
  ctx.font = "700 22px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  ctx.fillText("BOJOGAE · 맞춤 비교 브리핑", 64, 68);

  // Title
  ctx.fillStyle = "#0F172A";
  ctx.font = "800 42px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  ctx.fillText(title.slice(0, 28), 64, 130);

  // Subtitle
  ctx.fillStyle = "#475569";
  ctx.font = "600 24px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  ctx.fillText(subtitle.slice(0, 48), 64, 174);

  // Summary box
  ctx.fillStyle = "#ECFDF5";
  ctx.strokeStyle = "#A7F3D0";
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.roundRect(64, 210, width - 128, 120, 18);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#065F46";
  ctx.font = "700 24px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  const summaryLines = wrapCanvasText(ctx, summaryLine || "선택 조건 기준 상위 보험사 시세를 비교했습니다.", width - 190).slice(0, 3);
  summaryLines.forEach((ln, idx) => {
    ctx.fillText(ln, 96, 256 + idx * 34);
  });

  // Rows
  let y = 370;
  rows.slice(0, 4).forEach((row, idx) => {
    ctx.fillStyle = idx === 0 ? "#EFF6FF" : "#FFFFFF";
    ctx.strokeStyle = idx === 0 ? "#93C5FD" : "#E2E8F0";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.roundRect(64, y, width - 128, 96, 16);
    ctx.fill();
    ctx.stroke();

    // Rank pill
    ctx.fillStyle = idx === 0 ? "#2563EB" : "#64748B";
    ctx.beginPath();
    ctx.roundRect(92, y + 26, 72, 44, 22);
    ctx.fill();
    ctx.fillStyle = "#FFFFFF";
    ctx.font = "800 22px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(`${idx + 1}위`, 128, y + 56);
    ctx.textAlign = "left";

    // Insurer name & note
    ctx.fillStyle = "#0F172A";
    ctx.font = "800 30px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
    ctx.fillText(String(row.insurer || "-"), 186, y + 48);

    ctx.fillStyle = "#64748B";
    ctx.font = "600 20px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
    const metaStr = [row.benefit, row.note].filter(Boolean).join(" · ");
    ctx.fillText(metaStr.slice(0, 34), 186, y + 78);

    // Price
    ctx.fillStyle = idx === 0 ? "#1D4ED8" : "#0F172A";
    ctx.font = "800 30px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
    ctx.textAlign = "right";
    ctx.fillText(row.price != null ? `월 ${fmtWon(row.price)}` : "-", width - 96, y + 58);
    ctx.textAlign = "left";

    y += 116;
  });

  // Footer
  ctx.fillStyle = "#64748B";
  ctx.font = "500 18px 'Pretendard', 'Noto Sans KR', 'Malgun Gothic', sans-serif";
  const footLines = wrapCanvasText(ctx, footnote, width - 128).slice(0, 2);
  footLines.forEach((ln, i) => {
    ctx.fillText(ln, 64, height - 62 + i * 26);
  });

  const dataUrl = canvas.toDataURL("image/png");
  if (typeof navigator !== "undefined" && navigator.share && navigator.canShare) {
    try {
      const bin = atob(dataUrl.split(",")[1]);
      const arr = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i += 1) arr[i] = bin.charCodeAt(i);
      const file = new File([arr], filename, { type: "image/png" });
      if (navigator.canShare({ files: [file] }) && /Android/i.test(navigator.userAgent || "")) {
        navigator.share({ files: [file], title: filename }).catch(() => {});
        return true;
      }
    } catch {
      // Fall back to anchor download
    }
  }
  const link = document.createElement("a");
  link.href = dataUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  return true;
}
