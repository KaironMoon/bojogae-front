import { customerDefaults } from "../pages/crm/customer-defaults.js";
import { formatPhone, today } from "../pages/crm/crm-utils.js";
import {
  claimCustomerKey,
  parseClaimIdentityForCrm,
} from "../pages/claims/claim-customer-register-utils.js";

const UNAVAILABLE_STATUSES = new Set([401, 403, 503]);
const UNAVAILABLE_DETAILS = new Set(["crm_unavailable", "crm_schema_required"]);

export function normalizeCustomerName(name) {
  return String(name || "")
    .trim()
    .replace(/\s+/g, "")
    .toLowerCase();
}

export function normalizeLookupPhoneDigits(phone) {
  let digits = String(phone || "").replace(/\D/g, "");
  if (digits.length === 13 && digits.startsWith("8201")) {
    digits = digits.slice(2);
  } else if (
    (digits.length === 11 || digits.length === 12) &&
    digits.startsWith("821")
  ) {
    digits = `0${digits.slice(2)}`;
  } else if (
    digits.length === 10 &&
    ["10", "11", "16", "17", "18", "19"].includes(digits.slice(0, 2))
  ) {
    digits = `0${digits}`;
  }
  return digits;
}

function normalizeGenderValue(gender) {
  const value = String(gender || "")
    .trim()
    .toUpperCase();
  if (value === "MALE" || value === "FEMALE") return value;
  return "UNKNOWN";
}

function genderFromDigit(digit) {
  if (!digit) return "UNKNOWN";
  if ("13579".includes(digit)) return "MALE";
  if ("02468".includes(digit)) return "FEMALE";
  return "UNKNOWN";
}

export function extractCustomerIdentitySignals({
  rrn,
  residentNumber,
  birthDate,
  gender,
} = {}) {
  const rawIdentity = rrn ?? residentNumber ?? "";
  const digits = String(rawIdentity).replace(/\D/g, "");
  let prefix7 = "";
  let prefix6 = "";
  let inferredGender = "UNKNOWN";

  if (digits.length >= 7) {
    prefix7 = digits.slice(0, 7);
    prefix6 = digits.slice(0, 6);
    inferredGender = genderFromDigit(digits[6]);
  } else if (digits.length === 6) {
    prefix6 = digits;
  } else if (typeof birthDate === "string") {
    const trimmedBirth = birthDate.trim();
    const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(trimmedBirth);
    if (match) {
      prefix6 = `${match[1].slice(2)}${match[2]}${match[3]}`;
    }
  }

  return {
    prefix7,
    prefix6,
    gender: inferredGender !== "UNKNOWN" ? inferredGender : normalizeGenderValue(gender),
  };
}

export function namesLooselyMatch(a, b) {
  const left = normalizeCustomerName(a);
  const right = normalizeCustomerName(b);
  if (!left || !right) return false;
  if (left === right) return true;
  if (Math.min(left.length, right.length) >= 2) {
    return left.startsWith(right) || right.startsWith(left);
  }
  return false;
}

export function identitiesMatch(sigA, sigB) {
  if (!sigA || !sigB) return false;
  if (sigA.prefix7 && sigB.prefix7) {
    return sigA.prefix7 === sigB.prefix7;
  }
  if (sigA.prefix6 && sigB.prefix6) {
    if (sigA.prefix6 !== sigB.prefix6) return false;
    const knownA = sigA.gender === "MALE" || sigA.gender === "FEMALE";
    const knownB = sigB.gender === "MALE" || sigB.gender === "FEMALE";
    if (knownA && knownB && sigA.gender !== sigB.gender) return false;
    return true;
  }
  return false;
}

export function matchRegisteredCrmCustomer(
  candidates,
  { name, phone, rrn } = {},
) {
  const inputName = normalizeCustomerName(name);
  const inputPhone = normalizeLookupPhoneDigits(phone);
  const inputId = extractCustomerIdentitySignals({ rrn });

  for (const candidate of candidates || []) {
    if (!candidate || candidate.archived === true || candidate.is_deleted === true) {
      continue;
    }
    const cName = normalizeCustomerName(candidate.name);
    const cPhone = normalizeLookupPhoneDigits(candidate.phone);
    const cId = extractCustomerIdentitySignals({
      residentNumber: candidate.resident_number,
      birthDate: candidate.birth_date,
      gender: candidate.gender,
    });

    const samePhone = Boolean(inputPhone && cPhone && inputPhone === cPhone);
    const sameExactName = Boolean(inputName && cName && cName === inputName);
    const sameLooseName = namesLooselyMatch(cName, inputName);
    const sameIdentity = identitiesMatch(cId, inputId);

    if (samePhone && sameLooseName) return candidate;
    if (sameExactName && sameIdentity) return candidate;
    if (samePhone && sameIdentity) return candidate;
  }

  return null;
}

function isUnavailableError(error) {
  const status = error?.response?.status;
  const detail = error?.response?.data?.detail;
  return UNAVAILABLE_STATUSES.has(status) || UNAVAILABLE_DETAILS.has(detail);
}

export async function findRegisteredCrmCustomerWithFetcher(
  { name, phone, rrn } = {},
  fetchCustomers,
) {
  const trimmedName = String(name || "").trim();
  const phoneDigits = normalizeLookupPhoneDigits(phone);
  const queries = [];
  const seenQueryKeys = new Set();

  if (phoneDigits.length >= 8) {
    const key = `q:${phoneDigits}`;
    seenQueryKeys.add(key);
    queries.push({ q: phoneDigits, archived: false, page: 1, page_size: 20 });
  }
  if (trimmedName) {
    const key = `q:${trimmedName}`;
    if (!seenQueryKeys.has(key)) {
      seenQueryKeys.add(key);
      queries.push({ q: trimmedName, archived: false, page: 1, page_size: 30 });
    }
  }

  if (queries.length === 0) {
    return { status: "not_found", customer: null };
  }

  const settled = await Promise.allSettled(
    queries.map((params) => fetchCustomers(params)),
  );

  for (const result of settled) {
    if (result.status === "rejected" && isUnavailableError(result.reason)) {
      return { status: "unavailable", customer: null };
    }
  }

  const dedupedItems = [];
  const seenIds = new Set();
  let fulfilledCount = 0;

  for (const result of settled) {
    if (result.status !== "fulfilled") continue;
    fulfilledCount += 1;
    const items = Array.isArray(result.value?.items) ? result.value.items : [];
    for (const item of items) {
      if (!item) continue;
      if (item.id != null) {
        const idKey = String(item.id);
        if (seenIds.has(idKey)) continue;
        seenIds.add(idKey);
      }
      dedupedItems.push(item);
    }
  }

  const matched = matchRegisteredCrmCustomer(dedupedItems, { name, phone, rrn });
  if (matched) {
    return { status: "registered", customer: matched };
  }
  if (fulfilledCount === 0) {
    return { status: "error", customer: null };
  }
  return { status: "not_found", customer: null };
}

export function buildInsurerCustomerDraft(
  { customerForm, occupation = "" } = {},
  nowToday = today(),
) {
  const identityFields = parseClaimIdentityForCrm(customerForm?.rrn);
  return {
    ...customerDefaults,
    ...identityFields,
    name: String(customerForm?.name || "").trim(),
    phone: formatPhone(customerForm?.phone || ""),
    alias: "",
    occupation: String(occupation || "").trim().slice(0, 200),
    location: {
      address: String(customerForm?.address_base || "").trim(),
      lat: null,
      lng: null,
      accuracy: "NONE",
    },
    address_detail: String(customerForm?.address_detail || "").trim(),
    received_raw: nowToday,
  };
}

export function isLoadedInsurerCrmCustomerMatch(
  customerForm,
  loadedCrmCustomer,
) {
  const formName = normalizeCustomerName(customerForm?.name);
  const loadedName = normalizeCustomerName(loadedCrmCustomer?.name);
  return Boolean(loadedCrmCustomer?.id && formName && formName === loadedName);
}

export function shouldCheckInsurerCrmCustomer({
  customerForm,
  loadedCrmCustomer,
  handledCustomerKey,
} = {}) {
  const name = String(customerForm?.name || "").trim();
  if (!name) return false;
  if (isLoadedInsurerCrmCustomerMatch(customerForm, loadedCrmCustomer)) {
    return false;
  }
  const currentKey = claimCustomerKey(name, customerForm?.phone);
  if (handledCustomerKey && handledCustomerKey === currentKey) {
    return false;
  }
  return true;
}
