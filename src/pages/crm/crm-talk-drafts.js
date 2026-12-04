export function normalizePhoneDigits(phone) {
  const raw = String(phone || "").trim();
  if (!raw) return "";
  const hasPlus = raw.startsWith("+");
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return hasPlus ? `+${digits}` : digits;
}

export function buildSmsHref(phone, text = "") {
  const digits = normalizePhoneDigits(phone);
  if (!digits) return "";
  const cleanText = String(text ?? "").trim();
  if (!cleanText) return `sms:${digits}`;
  return `sms:${digits}?body=${encodeURIComponent(cleanText)}`;
}

export function applyTemplateWithCustomer(
  templateText,
  { customerName = "", multiRecipient = false } = {},
) {
  const raw = String(templateText ?? "");
  const name = String(customerName ?? "").trim();
  if (!multiRecipient && name) {
    return raw.replace(/\[\[\[이름\]\]\]/g, name);
  }
  return raw;
}

export function composeFinalTalkText(body, signatureBody = "") {
  const cleanBody = String(body ?? "").replace(/\s+$/g, "");
  const cleanSignature = String(signatureBody ?? "").trim();
  if (!cleanSignature) return cleanBody;
  if (!cleanBody) return cleanSignature;
  return `${cleanBody}\n\n${cleanSignature}`;
}

function getGreetingTarget(name, multiRecipient = false) {
  const clean = String(name ?? "").trim();
  if (multiRecipient || !clean) return "[[[이름]]] 고객님";
  return `${clean} 고객님`;
}

export function extractContractRecipients(contracts = []) {
  const list = Array.isArray(contracts) ? contracts : [];
  const seen = new Set();
  const recipients = [];

  for (const contract of list) {
    const parties = Array.isArray(contract?.parties) ? contract.parties : [];
    const sorted = [
      ...parties.filter((p) => p?.role === "INSURED"),
      ...parties.filter((p) => p?.role !== "INSURED"),
    ];
    for (const party of sorted) {
      if (!party) continue;
      const name = String(party.name || "").trim();
      const phone = String(party.phone || "").trim();
      const alias = String(party.alias || "").trim();
      const customerId = party.customer_id || null;
      if (!customerId && !name && !phone) continue;
      const key = customerId
        ? `id:${customerId}`
        : `name:${name}|phone:${normalizePhoneDigits(phone)}`;
      if (seen.has(key)) continue;
      seen.add(key);
      recipients.push({
        customerId,
        name: name || (party.same_as_holder ? "계약자 본인" : "고객"),
        alias,
        phone,
        role: party.role || "",
        archived: Boolean(contract?.archived),
      });
    }
  }

  return recipients;
}

function formatContractLabel(contract) {
  const parts = [contract?.insurer, contract?.product]
    .map((v) => String(v || "").trim())
    .filter(Boolean);
  return parts.length ? parts.join(" ") : "가입하신 보험";
}

function findReminderDate(reminders, kind) {
  const match = (reminders || []).find((item) => item?.kind === kind && item?.date);
  return match?.date || "";
}

export function buildContractTalkDraft({ contract, mode = "coverage" } = {}) {
  const recipients = extractContractRecipients([contract]);
  const primaryName = recipients[0]?.name || "";
  const target = getGreetingTarget(primaryName, false);
  const contractLabel = formatContractLabel(contract);
  const reminders = Array.isArray(contract?.reminders) ? contract.reminders : [];
  const waiverDate = findReminderDate(reminders, "waiver");
  const reductionDate = findReminderDate(reminders, "reduction");
  const ageDate = findReminderDate(reminders, "insurance_age");
  const birthdayDate = findReminderDate(reminders, "birthday");

  const coverageLines = [];
  if (waiverDate) coverageLines.push(`· 면책기간(90일) 종료 참고일: ${waiverDate}`);
  if (reductionDate) coverageLines.push(`· 감액기간 종료 참고일: ${reductionDate}`);
  const coverageDetail = coverageLines.length
    ? `\n\n${coverageLines.join("\n")}`
    : "";

  const presets = [
    {
      id: "coverage",
      label: "면책·감액 종료 안내",
      title: `${primaryName || "고객"}님 면책·감액 종료 안내`,
      text: `${target}, 안녕하세요!\n가입하신 [${contractLabel}] 계약의 면책·감액 기간 종료 일정을 안내해 드립니다.${coverageDetail}\n\n보장 개시 이후 청구 가능 항목이나 궁금한 점이 있으시면 언제든 편하게 카톡 남겨주세요.`,
    },
    {
      id: "insurance_age",
      label: "상령일 안내",
      title: `${primaryName || "고객"}님 상령일 안내`,
      text: `${target}, 안녕하세요!\n[${contractLabel}] 관련 피보험자 상령일(${ageDate || "도래 예정일"})이 다가오고 있어 미리 안내드립니다.\n\n보험나이가 변경되기 전에 부족한 보장이나 특약 조정 필요 여부를 점검해 보시면 유리할 수 있습니다. 편하신 시간에 말씀 주시면 간단히 확인해 드리겠습니다.`,
    },
    {
      id: "birthday",
      label: "생일·기념일 축하",
      title: `${primaryName || "고객"}님 생일·기념일 인사`,
      text: `${target}, ${birthdayDate ? `${birthdayDate} ` : ""}생일·계약 기념일을 진심으로 축하드립니다!\n항상 건강하고 평안한 하루 보내시길 바라며, [${contractLabel}] 보장이나 청구 관련 도움이 필요하시면 언제든 편하게 연락 주세요.`,
    },
    {
      id: "general",
      label: "계약 안부 인사",
      title: `${primaryName || "고객"}님 계약 안부 안내`,
      text: `${target}, 안녕하세요!\n보유 중이신 [${contractLabel}] 계약 관리 및 최근 건강·생활 변화에 맞춘 보장 점검이 필요하신지 안부 인사드립니다.\n\n보험금 청구 서류 안내나 보장 확인이 필요하시면 편하게 답장 주세요.`,
    },
  ];

  const active = presets.find((p) => p.id === mode) || presets[0];
  return { title: active.title, text: active.text, presets };
}

export function buildContractBatchTalkDraft({ contracts = [], reminder = "" } = {}) {
  const list = Array.isArray(contracts) ? contracts : [];
  if (list.length === 1) {
    const modeMap = {
      waiver: "coverage",
      reduction: "coverage",
      insurance_age: "insurance_age",
      birthday: "birthday",
    };
    return buildContractTalkDraft({
      contract: list[0],
      mode: modeMap[reminder] || "general",
    });
  }

  const target = getGreetingTarget("", true);
  const presets = [
    {
      id: "waiver",
      label: "면책종료 안내",
      title: "면책기간 종료 안내",
      text: `${target}, 안녕하세요!\n가입하신 보험 계약의 90일 면책기간 종료 시점이 다가와 안내드립니다.\n\n면책기간 이후 정상 보장이 개시되오니, 보장 내용 확인이나 청구 문의가 있으시면 언제든 편하게 연락 주세요.`,
    },
    {
      id: "reduction",
      label: "감액종료 안내",
      title: "감액기간 종료 안내",
      text: `${target}, 안녕하세요!\n가입하신 보험 계약의 감액기간 종료 시점이 다가와 안내드립니다.\n\n보장 한도와 약관 기준이 궁금하시거나 추가 점검이 필요하시면 편하게 카톡 남겨주세요.`,
    },
    {
      id: "insurance_age",
      label: "상령일 안내",
      title: "상령일 보장 점검 안내",
      text: `${target}, 안녕하세요!\n곧 보험나이가 올라가는 상령일이 도래하여 미리 안내드립니다.\n\n상령일 전후로 보험료 및 보장 조건이 달라질 수 있으니, 기존 보장 점검이나 리모델링 상담이 필요하시면 편하게 말씀해 주세요.`,
    },
    {
      id: "birthday",
      label: "생일·기념일 축하",
      title: "생일·기념일 축하 인사",
      text: `${target}, 소중한 기념일을 진심으로 축하드립니다!\n건강하고 행복한 시간 보내시길 바라며, 보험 관련 궁금한 점이나 청구 도움이 필요하시면 언제든 편하게 연락 주세요.`,
    },
    {
      id: "general",
      label: "안부·계약 점검",
      title: "계약 안부 및 보장 점검 안내",
      text: `${target}, 안녕하세요!\n가입 중이신 보험 계약의 보장 내용과 변경 사항을 점검해 드리고자 안부 인사드립니다.\n\n병원 진료 후 보험금 청구 서류 안내나 보장 확인이 필요하시면 편하게 답장 주세요.`,
    },
  ];

  const active = presets.find((p) => p.id === reminder) || presets[4];
  return { title: active.title, text: active.text, presets };
}

export function buildTaskEventTalkDraft(event = {}) {
  const target = getGreetingTarget(event.customer_name, false);
  const dateText = event.date || "예정일";
  const dDayLabel = event.days === 0 ? "오늘" : `${dateText}`;
  const titleText = String(event.title || "").trim();

  const presets = [
    {
      id: "BIRTHDAY",
      label: "생일 축하",
      title: `${event.customer_name || "고객"}님 생일 축하 인사`,
      text: `${target}, ${event.days === 0 ? "오늘 " : `${dateText} `}생일을 진심으로 축하드립니다!\n건강하고 행복한 하루 보내시길 바라며, 보험 보장이나 청구 관련 궁금한 점이 있으시면 언제든 편하게 연락 주세요.`,
    },
    {
      id: "SANGNYEONG",
      label: "상령일 안내",
      title: `${event.customer_name || "고객"}님 상령일 안내`,
      text: `${target}, 안녕하세요!\n다가오는 ${dDayLabel}은 보험나이 1세가 변경되는 상령일입니다.\n\n상령일 이전에는 동일 조건에서도 보험료가 유리할 수 있으니, 기존 보장에 부족한 부분이 없는지 편하실 때 가볍게 점검해 보시겠어요?`,
    },
    {
      id: "EXEMPTION",
      label: "면책종료 안내",
      title: `${event.customer_name || "고객"}님 면책종료 안내`,
      text: `${target}, 기쁜 소식 전해드립니다!\n${titleText ? `[${titleText}] 관련 ` : ""}90일 면책기간이 ${dDayLabel} 기준으로 종료되어 정상 보장이 개시됩니다.\n\n앞으로도 든든한 보장 관리 도와드리겠습니다. 궁금한 점은 언제든 카톡 남겨주세요.`,
    },
    {
      id: "REDUCTION",
      label: "감액종료 안내",
      title: `${event.customer_name || "고객"}님 감액종료 안내`,
      text: `${target}, 안녕하세요!\n${titleText ? `[${titleText}] 관련 ` : ""}감액기간이 ${dDayLabel} 기준으로 종료됩니다.\n\n이제 약관 기준에 따라 100% 보장 구간으로 전환되오니, 증권 확인이나 추가 점검이 필요하시면 편하게 말씀해 주세요.`,
    },
  ];

  const active = presets.find((p) => p.id === event.category) || {
    id: "EVENT",
    label: "이벤트 안내",
    title: `${event.customer_name || "고객"}님 일정 안내`,
    text: `${target}, 안녕하세요!\n${dateText}${titleText ? ` · ${titleText}` : ""} 일정 관련하여 안내드립니다.\n\n확인 후 궁금하신 점이나 상담 필요하신 사항이 있으시면 편하게 카톡 남겨주세요.`,
  };

  return { title: active.title, text: active.text, presets };
}

export function buildTaskTalkDraft(task = {}) {
  const customerName = task.customer_name || "";
  const target = getGreetingTarget(customerName, false);
  const dueDate = task.due_date || "";
  const timeText = task.time
    || (task.due_at ? String(task.due_at).slice(11, 16) : "");
  const whenText = [dueDate, timeText].filter(Boolean).join(" ") || "예정 일정";
  const address = task.location?.address || task.customer_location?.address || "";
  const titleText = String(task.title || "").trim();

  const presets = [
    {
      id: "VISIT",
      label: "방문 일정 확인",
      title: `${customerName || "고객"}님 방문 일정 확인`,
      text: `${target}, 안녕하세요!\n예정된 방문 일정 안내드립니다.\n\n· 일시: ${whenText}${address ? `\n· 장소: ${address}` : ""}${titleText ? `\n· 내용: ${titleText}` : ""}\n\n시간이나 장소 변경이 필요하시면 편하게 답장 주세요.`,
    },
    {
      id: "CALL",
      label: "통화·부재 안내",
      title: `${customerName || "고객"}님 통화 안내`,
      text: `${target}, 안녕하세요!\n${titleText ? `[${titleText}] 관련하여 ` : ""}연락드렸습니다.\n\n편하신 통화 가능 시간대를 남겨주시면 맞춰서 다시 연락드리겠습니다.`,
    },
    {
      id: "DOCUMENT",
      label: "제안서·리포트 전달",
      title: `${customerName || "고객"}님 보장분석 안내`,
      text: `${target}, 안녕하세요!\n요청하신 ${titleText || "보장분석 및 제안서 자료"} 정리하여 안내드립니다.\n\n살펴보신 후 궁금하신 점이나 조정하고 싶은 담보가 있으시면 편하게 말씀해 주세요.`,
    },
    {
      id: "REVIEW",
      label: "사후관리·케어",
      title: `${customerName || "고객"}님 사후관리 안내`,
      text: `${target}, 안녕하세요!\n${titleText || "계약 사후관리 및 주요 참고일"} 확인차 안내드립니다.\n\n보장 점검이나 보험금 청구 관련 도움이 필요하시면 언제든 편하게 연락 주세요.`,
    },
  ];

  const active = presets.find((p) => p.id === task.kind) || {
    id: "OTHER",
    label: "업무 안내",
    title: `${customerName || "고객"}님 안내 메시지`,
    text: `${target}, 안녕하세요!\n${titleText || "상담 및 안내 사항"} 확인차 연락드립니다.${dueDate ? ` (${whenText})` : ""}\n\n편하실 때 확인 후 답장 부탁드립니다.`,
  };

  return { title: active.title, text: active.text, presets };
}

export function buildCustomerTalkDraft({ customers = [] } = {}) {
  const list = Array.isArray(customers) ? customers : [];
  const multi = list.length !== 1;
  const primary = list[0];
  const name = primary?.name || "";
  const target = getGreetingTarget(name, multi);
  const titlePrefix = multi ? `선택 고객 ${list.length}명` : `${name || "고객"}님`;

  const presets = [
    {
      id: "greeting",
      label: "안부 인사",
      title: `${titlePrefix} 안부 인사`,
      text: `${target}, 안녕하세요!\n요즘 일교차가 큰데 건강히 잘 지내고 계신가요?\n\n보험 관련 궁금하신 점이나 병원 진료 후 청구하실 내역이 있으시면 언제든 편하게 카톡 남겨주세요.`,
    },
    {
      id: "review",
      label: "보장 점검 안내",
      title: `${titlePrefix} 보장 점검 안내`,
      text: `${target}, 안녕하세요!\n기존에 가입해 두신 보험의 보장 내용과 보험료가 현재 상황에 잘 맞는지 가볍게 점검해 드리고자 연락드렸습니다.\n\n편하신 시간에 말씀 주시면 핵심만 깔끔하게 정리해 드리겠습니다.`,
    },
    {
      id: "visit",
      label: "일정·통화 조율",
      title: `${titlePrefix} 일정 조율`,
      text: `${target}, 안녕하세요!\n관련 안내 말씀드리고자 연락드렸습니다.\n\n이번 주 중 편하신 통화 또는 미팅 가능 시간대를 알려주시면 맞춰서 연락드리겠습니다.`,
    },
    {
      id: "claim",
      label: "청구 서류 안내",
      title: `${titlePrefix} 보험금 청구 안내`,
      text: `${target}, 안녕하세요!\n병원 진료 후 보험금 청구가 필요하시면 아래 서류를 사진으로 찍어 보내주세요. 빠르게 청구 접수 도와드리겠습니다.\n\n1. 진료비 계산서·영수증\n2. 진료비 세부내역서\n3. 처방전 또는 진단명·질병코드 확인 서류`,
    },
  ];

  return {
    title: presets[0].title,
    text: presets[0].text,
    presets,
  };
}
