import { customerDefaults } from "../crm/customer-defaults.js";
import { formatPhone, today } from "../crm/crm-utils.js";

const CENTURY_BY_GENDER_DIGIT = {
  0: 1800,
  1: 1900,
  2: 1900,
  3: 2000,
  4: 2000,
  5: 1900,
  6: 1900,
  7: 2000,
  8: 2000,
  9: 1800,
};

export function claimCustomerKey(name, phone) {
  return `${String(name || "").trim()}|${String(phone || "").replace(/\D/g, "")}`;
}

/**
 * Parse a claim resident registration number (up to 13 digits) into safe CRM fields.
 * CRM only stores the leading 6 digits + 1 gender digit (YYMMDD-G); the trailing 6 digits are never retained.
 */
export function parseClaimIdentityForCrm(identityValue) {
  const digits = String(identityValue || "").replace(/\D/g, "");
  if (digits.length < 6) {
    return {
      resident_number: "",
      resident_number_manual: false,
      gender: "UNKNOWN",
      birth_raw: "",
      birth_date: null,
      birth_calendar: "UNKNOWN",
    };
  }

  const yymmdd = digits.slice(0, 6);
  if (digits.length === 6) {
    return {
      resident_number: yymmdd,
      resident_number_manual: true,
      gender: "UNKNOWN",
      birth_raw: "",
      birth_date: null,
      birth_calendar: "UNKNOWN",
    };
  }

  const g = digits[6];
  const century = CENTURY_BY_GENDER_DIGIT[g];
  const gender = "13579".includes(g) ? "MALE" : "FEMALE";
  const year = century + Number(yymmdd.slice(0, 2));
  const month = Number(yymmdd.slice(2, 4));
  const day = Number(yymmdd.slice(4, 6));
  const parsed = new Date(year, month - 1, day);
  const validDate =
    parsed.getFullYear() === year &&
    parsed.getMonth() === month - 1 &&
    parsed.getDate() === day;

  const mm = String(month).padStart(2, "0");
  const dd = String(day).padStart(2, "0");

  return {
    resident_number: `${yymmdd}-${g}`,
    resident_number_manual: true,
    gender,
    birth_raw: validDate ? `${year}${mm}${dd}` : "",
    birth_date: validDate ? `${year}-${mm}-${dd}` : null,
    birth_calendar: validDate ? "SOLAR" : "UNKNOWN",
  };
}

export function buildClaimCustomerDraft(payload, nowToday = today()) {
  const identityFields = parseClaimIdentityForCrm(payload?.insured_id);
  const name = String(payload?.insured_name || "").trim();
  const phone = formatPhone(payload?.insured_phone || "");
  const occupation = [payload?.insured_occupation, payload?.insured_work]
    .map((v) => String(v || "").trim())
    .filter(Boolean)
    .join(" / ")
    .slice(0, 200);
  const address = String(payload?.insured_address || "").trim();

  return {
    ...customerDefaults,
    ...identityFields,
    name,
    phone,
    alias: "",
    occupation,
    location: {
      address,
      lat: null,
      lng: null,
      accuracy: "NONE",
    },
    received_raw: nowToday,
  };
}

export function shouldPromptClaimCustomerRegister({
  payload,
  loadedInsuredName,
  handledCustomerKey,
}) {
  const insuredName = String(payload?.insured_name || "").trim();
  if (!insuredName) return false;
  if (
    loadedInsuredName &&
    insuredName === String(loadedInsuredName).trim()
  ) {
    return false;
  }
  const currentKey = claimCustomerKey(insuredName, payload?.insured_phone);
  if (handledCustomerKey && handledCustomerKey === currentKey) {
    return false;
  }
  return true;
}
