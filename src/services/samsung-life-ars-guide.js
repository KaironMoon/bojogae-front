export const SAMSUNG_LIFE_ARS_PHONE = "1599-9551";
export const SAMSUNG_LIFE_FAX_PHONE = "1599-9555";
export const SAMSUNG_LIFE_ARS_WAIT_MINUTES = 15;

export const AIA_LIFE_ARS_PHONE = "1599-9899";
export const AIA_LIFE_FAX_PHONE = "02-2021-4527";
export const AIA_LIFE_ARS_WAIT_MINUTES = 15;

export const SHINHAN_LIFE_ARS_PHONE = "080-580-5800";
export const SHINHAN_LIFE_FAX_PHONE = "02-2200-2999";
export const SHINHAN_LIFE_ARS_WAIT_MINUTES = 15;

export const TONGYANG_LIFE_ARS_PHONE = "1800-0390";
export const TONGYANG_LIFE_FAX_PHONE = "02-3289-4500";
export const TONGYANG_LIFE_ARS_WAIT_MINUTES = 15;

export const LIFE_INSURER_ARS_GUIDES = {
  SAMSUNG_LIFE: {
    insurerCode: "SAMSUNG_LIFE",
    insurerName: "삼성생명",
    arsPhone: SAMSUNG_LIFE_ARS_PHONE,
    faxPhone: SAMSUNG_LIFE_FAX_PHONE,
    waitMinutes: SAMSUNG_LIFE_ARS_WAIT_MINUTES,
    consultantCodeLabel: "컨설턴트 코드",
    consultantCodeSuffix: "#",
    requiresConsultantCode: true,
    serialNumberLabel: "동의서 일련번호",
    serialNumberLocation: "동의서 하단",
    serialNumberSuffix: "#",
    requiresSerialNumber: true,
    deadlineShort: "당일 완료 필수",
    operatingHoursNote: "",
    sameDayRule:
      "반드시 오늘(당일) 안에 완료해야 승인되며, 당일 미완료 시 다음 날 미승인 건 삭제 후 동의서를 재발행해야 합니다.",
    postTimeoutHint:
      "대기 시간(15분) 초과 후에도 오늘 안에 ARS 입력을 마치면 '다시 신청' 시 팩스 재발송 없이 승인 확인이 진행됩니다.",
  },
  AIA_LIFE: {
    insurerCode: "AIA_LIFE",
    insurerName: "AIA생명",
    arsPhone: AIA_LIFE_ARS_PHONE,
    faxPhone: AIA_LIFE_FAX_PHONE,
    waitMinutes: AIA_LIFE_ARS_WAIT_MINUTES,
    consultantCodeLabel: "",
    consultantCodeSuffix: "",
    requiresConsultantCode: false,
    serialNumberLabel: "발행번호 (6자리)",
    serialNumberLocation: "동의서 상단·하단",
    serialNumberSuffix: "",
    requiresSerialNumber: true,
    deadlineShort: "1영업일 이내 완료",
    operatingHoursNote:
      "AIA생명 ARS(1599-9899)는 야간·심야 시간대 이용이 제한되며, 다음 날 오전 09:00부터 다시 이용할 수 있습니다. (동의일 기준 1영업일 이내 완료 시 정상 승인)",
    sameDayRule:
      "동의일로부터 1영업일 이내에 완료해야 승인되며, 미승인 시 자동 삭제되어 상품설계(가상설계 제외) 및 청약이 불가합니다.",
    postTimeoutHint:
      "대기 시간(15분) 초과 후에도 1영업일 이내에 ARS 입력을 마치면 '다시 신청' 시 팩스 재발송 없이 승인 확인이 진행됩니다.",
  },
  SHINHAN_LIFE: {
    insurerCode: "SHINHAN_LIFE",
    insurerName: "신한라이프",
    arsPhone: SHINHAN_LIFE_ARS_PHONE,
    faxPhone: SHINHAN_LIFE_FAX_PHONE,
    waitMinutes: SHINHAN_LIFE_ARS_WAIT_MINUTES,
    consultantCodeLabel: "",
    consultantCodeSuffix: "",
    requiresConsultantCode: false,
    serialNumberLabel: "발행번호 (11자리)",
    serialNumberLocation: "동의서 우측 상단",
    serialNumberSuffix: "",
    requiresSerialNumber: true,
    deadlineShort: "웹링크·ARS 입력 필요",
    operatingHoursNote: "",
    sameDayRule:
      "팩스 승인 후 고객 휴대폰으로 발송된 웹링크 문자 또는 ARS(080-580-5800)로 발행번호와 주민등록번호를 입력하면 즉시 고객등록이 완료됩니다.",
    postTimeoutHint:
      "대기 시간(15분) 초과 후에도 웹링크 문자 또는 ARS(080-580-5800)로 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 팩스 재발송 없이 등록이 진행됩니다.",
  },
  TONGYANG_LIFE: {
    insurerCode: "TONGYANG_LIFE",
    insurerName: "동양생명",
    arsPhone: TONGYANG_LIFE_ARS_PHONE,
    faxPhone: TONGYANG_LIFE_FAX_PHONE,
    waitMinutes: TONGYANG_LIFE_ARS_WAIT_MINUTES,
    consultantCodeLabel: "",
    consultantCodeSuffix: "",
    requiresConsultantCode: false,
    serialNumberLabel: "고객인증번호 (13자리)",
    serialNumberLocation: "동의서 상단·하단",
    serialNumberSuffix: "",
    requiresSerialNumber: true,
    deadlineShort: "당일 완료 필수",
    operatingHoursNote: "",
    sameDayRule:
      "반드시 오늘(당일) 안에 ARS(1800-0390) 입력과 팩스 승인을 완료해야 하며, 미완료 시 다음 날 자정 자동 삭제되어 재발행이 필요합니다.",
    postTimeoutHint:
      "대기 시간(15분) 초과 후에도 오늘 안에 ARS(1800-0390)로 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 팩스 재발송 없이 등록이 진행됩니다.",
  },
};

function resolveInsurerCode(jobOrCode) {
  if (jobOrCode && typeof jobOrCode === "object") {
    return String(jobOrCode.insurer_code || "").trim().toUpperCase();
  }
  return String(jobOrCode || "").trim().toUpperCase();
}

export function getLifeInsurerArsGuide(jobOrCode) {
  const code = resolveInsurerCode(jobOrCode);
  return code ? LIFE_INSURER_ARS_GUIDES[code] || null : null;
}

export function hasLifeInsurerArsGuide(jobOrCode) {
  return Boolean(getLifeInsurerArsGuide(jobOrCode));
}

export function isLifeInsurerArsWaitingJob(job) {
  return Boolean(
    job &&
      hasLifeInsurerArsGuide(job.insurer_code) &&
      String(job.status || "").trim().toUpperCase() === "FAX_SENT"
  );
}

export function isSamsungLifeArsWaitingJob(job) {
  return Boolean(
    job &&
      resolveInsurerCode(job.insurer_code) === "SAMSUNG_LIFE" &&
      String(job.status || "").trim().toUpperCase() === "FAX_SENT"
  );
}

export function getLifeInsurerArsSteps(jobOrCode, agentId = "", serialNumber = "") {
  const guide = getLifeInsurerArsGuide(jobOrCode);
  if (!guide) return [];
  const cleanAgentId = String(agentId || "").trim();
  const cleanSerial = String(serialNumber || "").trim();
  const serialSuffix = guide.serialNumberSuffix ?? "";
  const serialLoc = guide.serialNumberLocation || "동의서 하단";
  const steps = [`고객이 ${guide.arsPhone}으로 전화`];
  if (guide.requiresConsultantCode) {
    steps.push(
      cleanAgentId
        ? `${guide.consultantCodeLabel} ${cleanAgentId} 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
        : `${serialLoc} ${guide.consultantCodeLabel} 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
  }
  if (guide.requiresSerialNumber) {
    if (serialSuffix) {
      steps.push(
        cleanSerial
          ? `${serialLoc} ${guide.serialNumberLabel} ${cleanSerial} 입력 후 ${serialSuffix}(우물정자) 입력`
          : `${serialLoc} ${guide.serialNumberLabel} 입력 후 ${serialSuffix}(우물정자) 입력`
      );
    } else {
      steps.push(
        cleanSerial
          ? `${guide.serialNumberLabel} ${cleanSerial} 입력`
          : `${serialLoc} ${guide.serialNumberLabel} 입력`
      );
    }
  }
  steps.push("안내 음성에 따라 주민등록번호 13자리 직접 입력");
  return steps;
}

export function buildLifeInsurerCustomerArsGuideText(
  jobOrCode,
  { customerName = "", agentId = "", serialNumber = "" } = {}
) {
  const guide = getLifeInsurerArsGuide(jobOrCode) || LIFE_INSURER_ARS_GUIDES.SAMSUNG_LIFE;
  const cleanName = String(customerName || "").trim();
  const cleanAgentId = String(agentId || "").trim();
  const cleanSerial = String(serialNumber || "").trim();
  const serialSuffix = guide.serialNumberSuffix ?? "";
  const serialLoc = guide.serialNumberLocation || "동의서 하단";
  const namePrefix = cleanName ? `${cleanName} 고객님, ` : "";
  const lines = [
    `${namePrefix}${guide.insurerName} 가입설계 동의서 팩스 접수가 완료되었습니다.`,
    "최종 승인을 위해 아래 순서대로 전화해 직접 입력해 주세요.",
    `1) ${guide.insurerName} ARS 전화: ${guide.arsPhone}`,
  ];
  let stepNo = 2;
  if (guide.requiresConsultantCode) {
    lines.push(
      cleanAgentId
        ? `${stepNo}) ${guide.consultantCodeLabel} 입력: ${cleanAgentId} 누른 뒤 ${guide.consultantCodeSuffix}(우물정자) 입력`
        : `${stepNo}) ${guide.consultantCodeLabel} 입력: ${serialLoc} ${guide.consultantCodeLabel} 누른 뒤 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
    stepNo += 1;
  }
  if (guide.requiresSerialNumber) {
    if (serialSuffix) {
      lines.push(
        cleanSerial
          ? `${stepNo}) ${guide.serialNumberLabel} 입력: ${cleanSerial} 누른 뒤 ${serialSuffix}(우물정자) 입력`
          : `${stepNo}) ${guide.serialNumberLabel} 입력: ${serialLoc} ${guide.serialNumberLabel} 누른 뒤 ${serialSuffix}(우물정자) 입력`
      );
    } else {
      lines.push(
        cleanSerial
          ? `${stepNo}) ${guide.serialNumberLabel} 입력: ${cleanSerial}`
          : `${stepNo}) ${guide.serialNumberLabel} 입력: ${serialLoc} ${guide.serialNumberLabel} 확인 후 입력`
      );
    }
    stepNo += 1;
  }
  lines.push(`${stepNo}) 안내 음성에 따라 주민등록번호 13자리 입력`);
  lines.push(`※ ${guide.sameDayRule}`);
  if (guide.operatingHoursNote) {
    lines.push(`※ ${guide.operatingHoursNote}`);
  }
  return lines.join("\n");
}

export function buildSamsungLifeCustomerArsGuideText(
  customerName = "",
  agentId = "",
  serialNumber = ""
) {
  return buildLifeInsurerCustomerArsGuideText("SAMSUNG_LIFE", {
    customerName,
    agentId,
    serialNumber,
  });
}

export function getLifeInsurerArsFallbackMessage(
  insurerCode,
  status,
  errorCode,
  rawMessage = ""
) {
  const code = resolveInsurerCode(insurerCode);
  const st = String(status || "").trim().toUpperCase();
  const errCode = String(errorCode || "").trim().toUpperCase();
  const raw = String(rawMessage || "").trim();

  if (code === "AIA_LIFE") {
    if (st === "FAX_SENT") {
      if (raw.includes("재발송 생략") || raw.includes("재발송 없이")) {
        return (
          `기존 당일 동의서 팩스(${AIA_LIFE_FAX_PHONE}) 접수가 확인되어 재발송 없이 승인 확인 중입니다. ` +
          `고객이 AIA생명 ARS(${AIA_LIFE_ARS_PHONE})로 전화해 발행번호(6자리) 및 주민등록번호를 직접 입력해야 최종 승인됩니다. ` +
          `(야간 제한 · 익일 09:00부터 가능 · 동의일로부터 1영업일 이내 · 최대 ${AIA_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
        );
      }
      return (
        `동의서 팩스(${AIA_LIFE_FAX_PHONE}) 발송이 완료되었습니다. ` +
        `고객이 AIA생명 ARS(${AIA_LIFE_ARS_PHONE})로 전화해 발행번호(6자리) 및 주민등록번호를 직접 입력해야 최종 승인됩니다. ` +
        `(야간 제한 · 익일 09:00부터 가능 · 동의일로부터 1영업일 이내 · 최대 ${AIA_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
      );
    }
    if (st === "FAILED" && errCode === "FAX_CONSENT_TIMEOUT") {
      if (raw.includes("반송") || /(서명 누락|서명 불량|체크 누락)/.test(raw)) {
        return (
          "AIA생명 동의서가 서명 또는 동의 체크 누락으로 반송 처리되었습니다. " +
          "서명 상태를 확인한 뒤 '다시 신청'해 주세요."
        );
      }
      return (
        `AIA생명 동의 승인(팩스 ${AIA_LIFE_FAX_PHONE} + 고객 ARS ${AIA_LIFE_ARS_PHONE} 발행번호 6자리·주민등록번호 입력)이 대기 시간 내에 확인되지 않았습니다. ` +
        `고객이 동의일로부터 1영업일 이내에 ${AIA_LIFE_ARS_PHONE}로 발행번호(6자리)와 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 ` +
        "팩스 재발송 없이 승인 확인이 진행됩니다. (야간 제한 · 익일 09:00부터 가능 · 1영업일 미완료 시 자동 삭제)"
      );
    }
    return null;
  }

  if (code === "SHINHAN_LIFE") {
    if (st === "FAX_SENT") {
      if (raw.includes("웹링크") || raw.includes("승인되었습니다")) {
        return raw;
      }
      return (
        `신한라이프 서면동의서 팩스(${SHINHAN_LIFE_FAX_PHONE}) 발송이 완료되었습니다. ` +
        `팩스 승인 후 고객 휴대폰으로 발송된 웹링크 문자 또는 ARS(${SHINHAN_LIFE_ARS_PHONE})로 ` +
        `발행번호(11자리)와 주민등록번호를 입력해 주세요. (최대 ${SHINHAN_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
      );
    }
    if (st === "FAILED" && errCode === "FAX_CONSENT_TIMEOUT") {
      return (
        `신한라이프 동의 승인(팩스 ${SHINHAN_LIFE_FAX_PHONE} + 웹링크 문자 또는 ARS ${SHINHAN_LIFE_ARS_PHONE})이 대기 시간 내에 확인되지 않았습니다. ` +
        `고객이 웹링크 문자 또는 ${SHINHAN_LIFE_ARS_PHONE}로 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 ` +
        "팩스 재발송 없이 등록이 진행됩니다."
      );
    }
    return null;
  }

  if (code === "TONGYANG_LIFE") {
    if (st === "FAX_SENT") {
      return (
        `동양생명 서면동의서 팩스(${TONGYANG_LIFE_FAX_PHONE}) 발송이 완료되었습니다. ` +
        `고객이 동양생명 ARS(${TONGYANG_LIFE_ARS_PHONE})로 전화해 주민등록번호를 입력하고 팩스 승인이 완료되면 ` +
        `자동으로 고객등록이 진행됩니다. (당일 완료 필수 · 미완료 시 익일 자정 자동 삭제 · 최대 ${TONGYANG_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
      );
    }
    if (st === "FAILED" && errCode === "FAX_CONSENT_TIMEOUT") {
      return (
        `동양생명 동의 승인(팩스 ${TONGYANG_LIFE_FAX_PHONE} + 고객 ARS ${TONGYANG_LIFE_ARS_PHONE} 주민등록번호 입력)이 대기 시간 내에 확인되지 않았습니다. ` +
        `고객이 오늘 안에 ${TONGYANG_LIFE_ARS_PHONE}로 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 ` +
        "팩스 재발송 없이 등록이 진행됩니다."
      );
    }
    return null;
  }

  return getSamsungLifeArsFallbackMessage(status, errorCode, rawMessage);
}

export function getSamsungLifeArsFallbackMessage(status, errorCode, rawMessage = "") {
  const st = String(status || "").trim().toUpperCase();
  const code = String(errorCode || "").trim().toUpperCase();
  const raw = String(rawMessage || "").trim();

  if (st === "FAX_SENT") {
    if (raw.includes("재발송 생략") || raw.includes("재발송 없이")) {
      return (
        `기존 당일 동의서 팩스(${SAMSUNG_LIFE_FAX_PHONE}) 접수가 확인되어 재발송 없이 승인 확인 중입니다. ` +
        `고객이 삼성생명 ARS(${SAMSUNG_LIFE_ARS_PHONE})로 전화해 컨설턴트 코드+#(우물정자) · 동의서 일련번호+# → 주민등록번호를 직접 입력해야 최종 승인됩니다. ` +
        `(당일 내 완료 필수 · 미완료 시 다음 날 삭제 후 재발행 필요 · 최대 ${SAMSUNG_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
      );
    }
    return (
      `동의서 팩스(${SAMSUNG_LIFE_FAX_PHONE}) 발송이 완료되었습니다. ` +
      `고객이 삼성생명 ARS(${SAMSUNG_LIFE_ARS_PHONE})로 전화해 컨설턴트 코드+#(우물정자) · 동의서 일련번호+# → 주민등록번호를 직접 입력해야 최종 승인됩니다. ` +
      `(당일 내 완료 필수 · 미완료 시 다음 날 삭제 후 재발행 필요 · 최대 ${SAMSUNG_LIFE_ARS_WAIT_MINUTES}분 자동 확인 대기)`
    );
  }

  if (st === "FAILED" && code === "FAX_CONSENT_TIMEOUT") {
    if (raw.includes("당일발행") || raw.includes("(07)")) {
      return (
        `삼성생명 동의서는 발행 당일 내에 팩스(${SAMSUNG_LIFE_FAX_PHONE})와 고객 ARS(${SAMSUNG_LIFE_ARS_PHONE}) 승인이 모두 완료되어야 합니다. ` +
        "'다시 신청'을 누르면 기존 미승인 건을 정리한 뒤 새 동의서를 재발행합니다."
      );
    }
    if (raw.includes("반송") || /(서명 누락|서명 불량|체크 누락)/.test(raw)) {
      return (
        "삼성생명 동의서가 서명 또는 동의 체크 누락으로 미승인 처리되었습니다. " +
        "서명 상태를 확인한 뒤 '다시 신청'해 주세요."
      );
    }
    return (
      `삼성생명 동의 승인(팩스 ${SAMSUNG_LIFE_FAX_PHONE} + 고객 ARS ${SAMSUNG_LIFE_ARS_PHONE} 주민등록번호 입력)이 대기 시간 내에 확인되지 않았습니다. ` +
      `고객이 오늘 안에 ${SAMSUNG_LIFE_ARS_PHONE}로 컨설턴트 코드+# · 일련번호+# 및 주민등록번호 입력을 완료한 뒤 '다시 신청'을 누르면 ` +
      "팩스 재발송 없이 승인 확인이 진행됩니다. (당일 미완료 시 다음 날 재발행 필요)"
    );
  }

  return null;
}
