export const SAMSUNG_LIFE_ARS_PHONE = "1599-9551";
export const SAMSUNG_LIFE_FAX_PHONE = "1599-9555";
export const SAMSUNG_LIFE_ARS_WAIT_MINUTES = 15;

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
    requiresSerialNumber: true,
    sameDayRule:
      "반드시 오늘(당일) 안에 완료해야 승인되며, 당일 미완료 시 다음 날 미승인 건 삭제 후 동의서를 재발행해야 합니다.",
    postTimeoutHint:
      "대기 시간(15분) 초과 후에도 오늘 안에 ARS 입력을 마치면 '다시 신청' 시 팩스 재발송 없이 승인 확인이 진행됩니다.",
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
  const steps = [`고객이 ${guide.arsPhone}으로 전화`];
  if (guide.requiresConsultantCode) {
    steps.push(
      cleanAgentId
        ? `${guide.consultantCodeLabel} ${cleanAgentId} 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
        : `동의서 하단 ${guide.consultantCodeLabel} 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
  }
  if (guide.requiresSerialNumber) {
    steps.push(
      cleanSerial
        ? `동의서 하단 일련번호 ${cleanSerial} 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
        : `동의서 하단 일련번호 입력 후 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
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
        : `${stepNo}) ${guide.consultantCodeLabel} 입력: 동의서 하단 ${guide.consultantCodeLabel} 누른 뒤 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
    stepNo += 1;
  }
  if (guide.requiresSerialNumber) {
    lines.push(
      cleanSerial
        ? `${stepNo}) ${guide.serialNumberLabel} 입력: ${cleanSerial} 누른 뒤 ${guide.consultantCodeSuffix}(우물정자) 입력`
        : `${stepNo}) ${guide.serialNumberLabel} 입력: 동의서 하단 일련번호 누른 뒤 ${guide.consultantCodeSuffix}(우물정자) 입력`
    );
    stepNo += 1;
  }
  lines.push(`${stepNo}) 안내 음성에 따라 주민등록번호 13자리 입력`);
  lines.push(`※ ${guide.sameDayRule}`);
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
