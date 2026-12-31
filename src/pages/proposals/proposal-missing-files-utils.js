const COVERAGE_FILENAME_RE = /보장분석|kb_coverage|보장내역|가입담보|가입내역|롯데.*보장/i;
const KB_CLAIM_HISTORY_FILENAME_RE = /업계보상력|기청구|사고력|보상력|지급이력/i;
const HEALTH_FILENAME_RE = /건강e음|건강이음|개인진료|기본진료|세부진료|진료기록|진료정보|진료내역|검진|처방|투약|hira|nhis|요양급여|진단서|수술확인서|입퇴원|영수증/i;
const IMAGE_EXT_RE = /\.(png|jpe?g|webp)$/i;
const PDF_EXT_RE = /\.pdf$/i;
const EXCEL_EXT_RE = /\.(xlsx|xls)$/i;

const KB_POLICIES_BY_FOLDER = {
  "미청구 보험": {
    key: "unclaimed",
    includeCoverage: true,
    includeClaimHistory: true,
    hideUploadWhenCoverageAttached: false,
    label: "보장분석 PDF + 업계보상력",
    helperText: "보장분석과 업계보상력이 자동으로 첨부됩니다. 아래 업로드 영역에 건강e음 진료기록 PDF만 추가하시면 됩니다.",
  },
  "보험금_예상_수령액_계산_KB": {
    key: "kb_claim_calc",
    includeCoverage: true,
    includeClaimHistory: true,
    hideUploadWhenCoverageAttached: false,
    label: "보장분석 PDF + 업계보상력",
    helperText: "보장분석과 업계보상력이 자동으로 첨부됩니다. 아래 업로드 영역에 고객 진료/치료 기록 사진이나 서류를 추가해 주세요.",
  },
  "보장분석": {
    key: "coverage_analysis",
    includeCoverage: true,
    includeClaimHistory: false,
    hideUploadWhenCoverageAttached: true,
    label: "보장분석 PDF",
    helperText: "최신 KB 보장분석 PDF가 자동 첨부되었습니다. 문서 제목과 고객 연결만 확인하고 바로 생성하세요.",
  },
  "보장분석표_요약_KB": {
    key: "coverage_summary_kb",
    includeCoverage: true,
    includeClaimHistory: false,
    hideUploadWhenCoverageAttached: true,
    label: "보장분석 PDF",
    helperText: "최신 KB 보장분석 PDF가 자동 첨부되었습니다. 바로 보고서를 생성할 수 있습니다.",
  },
  "리모델링_구계약_신계약_종합정리": {
    key: "remodeling",
    includeCoverage: true,
    includeClaimHistory: false,
    hideUploadWhenCoverageAttached: true,
    label: "보장분석 PDF",
    helperText: "기존 보장분석 PDF가 자동 첨부되었습니다. 아래에서 만들어진 보고서(신규 제안)를 선택하고 필요 시 해지할 보험을 입력해 주세요.",
  },
};

const MULTI_COMPARE_FOLDERS = new Set([
  "보장비교",
  "연금_종신_비교",
  "간병인_비교",
  "태아보험_30세_100세_비교",
  "태아보험_보험사별_비교",
  "펫보험_비교_삼성_KB",
]);

function inferFolderFromTitle(title) {
  const t = String(title || "");
  if (!t) return "";
  if (t.includes("미청구") && (t.includes("건강e음") || t.includes("건강이음"))) return "미청구 보험";
  if (t.includes("보장분석") && t.includes("건강이음 아님")) return "보험금_예상_수령액_계산_KB";
  if (t.includes("보장분석표 1장 요약")) return "보장분석표_요약_KB";
  if (t.includes("리모델링")) return "리모델링_구계약_신계약_종합정리";
  if (t.includes("보장분석-문제점") || t.includes("보장분석 분석")) return "보장분석";
  if (t.includes("건강e음") && t.includes("고지사항")) return "건강이음_고지사항_추출";
  if (t.includes("기존 보험 VS 신규 보험")) return "기존_신규_보험_비교";
  return "";
}

export function resolvePromptFolder(prompt) {
  const folder = String(prompt?.report_folder || "").trim();
  if (folder) return folder;
  return inferFolderFromTitle(prompt?.title);
}

export function resolveTargetFieldKey(visibleInputSchema = []) {
  const fileFields = (visibleInputSchema || []).filter((f) => f?.type === "file");
  if (!fileFields.length) return "";
  const pdfField = fileFields.find((f) => !f.file_types?.length || f.file_types.includes("pdf"));
  return (pdfField || fileFields[0]).key || "";
}

export function resolveMaxFilesForTarget(prompt, visibleInputSchema = [], targetFieldKey = "") {
  if (targetFieldKey) {
    const field = (visibleInputSchema || []).find((f) => f?.key === targetFieldKey);
    if (field && Number.isFinite(Number(field.max_files))) {
      return Number(field.max_files);
    }
  }
  const promptMax = Number(prompt?.max_input_files);
  return Number.isFinite(promptMax) && promptMax > 0 ? promptMax : 10;
}

export function getKbAutoAttachPolicy(prompt, visibleInputSchema = []) {
  if (!prompt) return null;
  const folder = resolvePromptFolder(prompt);
  const base = KB_POLICIES_BY_FOLDER[folder];
  if (!base) return null;
  const targetFieldKey = resolveTargetFieldKey(visibleInputSchema);
  return {
    ...base,
    folder,
    targetFieldKey,
    maxFiles: resolveMaxFilesForTarget(prompt, visibleInputSchema, targetFieldKey),
  };
}

export function resolveKbFieldOverrides({
  kbPolicy,
  attachedVaultDocs = [],
  fieldUploads = {},
  files = [],
}) {
  if (!kbPolicy) {
    return { fieldOverrides: {}, hideLegacyDropzone: false };
  }
  const hasCoverage = (attachedVaultDocs || []).some((doc) => doc?.kind === "coverage");
  if (!hasCoverage) {
    return { fieldOverrides: {}, hideLegacyDropzone: false };
  }

  const targetKey = kbPolicy.targetFieldKey || "";
  const claimCount = (attachedVaultDocs || []).filter((doc) => doc?.kind === "claim_history").length;
  const hasClaimHistory = claimCount > 0;
  const fieldOverrides = {};
  let hideLegacyDropzone = false;

  if (kbPolicy.hideUploadWhenCoverageAttached) {
    if (!targetKey) {
      if ((files || []).length === 0) {
        hideLegacyDropzone = true;
      }
    } else if ((fieldUploads?.[targetKey] || []).length === 0) {
      fieldOverrides[targetKey] = { hidden: true };
    }
  } else if (kbPolicy.folder === "미청구 보험" && targetKey) {
    if (hasClaimHistory) {
      fieldOverrides[targetKey] = {
        label: "건강e음 상세 진료기록 PDF 추가",
        help: `KB 보장분석 PDF와 업계보상력 ${claimCount}건이 자동 첨부되었습니다. 고객의 건강e음 상세 진료기록 PDF(또는 엑셀)만 추가로 첨부해 주세요.`,
        dropzonePrompt: "건강e음 상세 진료기록 PDF 선택 또는 드래그",
        statusBadge: "KB 보장분석·업계보상력 자동 첨부됨",
      };
    } else {
      fieldOverrides[targetKey] = {
        label: "건강e음 진료기록 PDF (필수) · 기청구이력 사진 (선택)",
        help: "KB 보장분석 PDF가 자동 첨부되었습니다. 건강e음 상세 진료기록 PDF를 첨부해 주세요. (기청구이력 사진도 함께 올리거나 위에서 자동 수집할 수 있습니다.)",
        dropzonePrompt: "건강e음 진료기록 PDF · 기청구이력 사진 선택 또는 드래그",
        statusBadge: "KB 보장분석 자동 첨부됨",
      };
    }
  } else if (kbPolicy.folder === "보험금_예상_수령액_계산_KB" && targetKey) {
    fieldOverrides[targetKey] = {
      label: "고객 진료/치료 기록 · 청구 서류 추가",
      help: hasClaimHistory
        ? `KB 보장분석 PDF와 업계보상력 ${claimCount}건이 자동 첨부되었습니다. 고객에게 받은 진단서·수술확인서·영수증·진료기록 사진/PDF만 추가로 올려주세요.`
        : "KB 보장분석 PDF가 자동 첨부되었습니다. 고객에게 받은 진단서·수술확인서·영수증·진료기록 사진/PDF만 추가로 올려주세요.",
      dropzonePrompt: "진료/치료 기록 사진 · 청구 서류 선택 또는 드래그",
      statusBadge: hasClaimHistory
        ? "KB 보장분석·업계보상력 자동 첨부됨"
        : "KB 보장분석 자동 첨부됨",
    };
  }

  return { fieldOverrides, hideLegacyDropzone };
}

function normalizeEntries({ files = [], fieldUploads = {}, attachedVaultDocs = [], visibleInputSchema = [] }) {
  const entries = [];
  const hasCustomFileFields = (visibleInputSchema || []).some((f) => f?.type === "file");
  if (hasCustomFileFields) {
    for (const field of visibleInputSchema) {
      if (field?.type !== "file") continue;
      for (const file of fieldUploads?.[field.key] || []) {
        entries.push({
          source: "local",
          fieldKey: field.key,
          name: String(file?.name || ""),
          type: String(file?.type || "").toLowerCase(),
          vaultKind: "",
        });
      }
    }
  } else {
    for (const file of files || []) {
      entries.push({
        source: "local",
        fieldKey: "",
        name: String(file?.name || ""),
        type: String(file?.type || "").toLowerCase(),
        vaultKind: "",
      });
    }
  }
  for (const doc of attachedVaultDocs || []) {
    entries.push({
      source: "vault",
      fieldKey: String(doc?.fieldKey || ""),
      name: String(doc?.original_filename || doc?.title || ""),
      type: String(doc?.content_type || "").toLowerCase(),
      vaultKind: String(doc?.kind || ""),
    });
  }
  return entries;
}

function classifyEntry(entry) {
  const name = entry.name || "";
  const type = entry.type || "";
  const isPdf = entry.vaultKind === "coverage" || type === "application/pdf" || PDF_EXT_RE.test(name);
  const isImage = entry.vaultKind === "claim_history" || type.startsWith("image/") || IMAGE_EXT_RE.test(name);
  const isExcel = type.includes("spreadsheet") || type.includes("excel") || EXCEL_EXT_RE.test(name);
  const isCoverage = entry.vaultKind === "coverage" || (isPdf && COVERAGE_FILENAME_RE.test(name));
  const isKbClaimHistory = entry.vaultKind === "claim_history" || (!isCoverage && KB_CLAIM_HISTORY_FILENAME_RE.test(name));
  const isHealth = !isCoverage && !isKbClaimHistory && (isExcel || HEALTH_FILENAME_RE.test(name));
  const isCustomerDoc = !isCoverage && !isKbClaimHistory;
  const isUnclassifiedPdf = isPdf && !isCoverage && !isKbClaimHistory && !isHealth;
  return {
    isPdf,
    isImage,
    isExcel,
    isCoverage,
    isKbClaimHistory,
    isHealth,
    isCustomerDoc,
    isUnclassifiedPdf,
  };
}

export function evaluatePromptMissingFiles({
  prompt,
  visibleInputSchema = [],
  files = [],
  fieldUploads = {},
  attachedVaultDocs = [],
  inputValues = {},
}) {
  const folder = resolvePromptFolder(prompt);
  const entries = normalizeEntries({ files, fieldUploads, attachedVaultDocs, visibleInputSchema });
  const classified = entries.map((entry) => ({ entry, ...classifyEntry(entry) }));

  const statusItems = [];
  const missingRequired = [];
  const missingRecommended = [];
  const wrongFileWarnings = [];

  if (folder === "미청구 보험") {
    const explicitCoverage = classified.filter((c) => c.isCoverage);
    const explicitHealth = classified.filter((c) => c.isHealth);
    const claimImages = classified.filter((c) => c.isKbClaimHistory || (c.isImage && !c.isHealth));
    const unclassifiedPdfs = classified.filter((c) => c.isUnclassifiedPdf);

    // 일반 파일명 PDF 2개 이상 첨부 시 두 필수 PDF가 모두 있는 것으로 간주해 오탐 방지
    const assumeBothPresent = !explicitCoverage.length && !explicitHealth.length && unclassifiedPdfs.length >= 2;
    const hasCoverage = explicitCoverage.length > 0 || assumeBothPresent || (explicitHealth.length > 0 && unclassifiedPdfs.length >= 1);
    const hasHealth = explicitHealth.length > 0 || assumeBothPresent || (explicitCoverage.length > 0 && unclassifiedPdfs.length >= 1);
    const hasClaimHistory = claimImages.length > 0;

    statusItems.push({
      key: "coverage",
      label: "보장분석 PDF",
      required: true,
      present: hasCoverage,
      detail: explicitCoverage.length
        ? explicitCoverage[0].entry.name
        : hasCoverage
          ? "첨부된 PDF 확인됨"
          : "미첨부",
    });
    statusItems.push({
      key: "health",
      label: "건강e음 진료기록",
      required: true,
      present: hasHealth,
      detail: explicitHealth.length
        ? explicitHealth[0].entry.name
        : hasHealth
          ? "첨부된 PDF 확인됨"
          : "미첨부",
    });
    statusItems.push({
      key: "claim_history",
      label: "KB 업계보상력 (권장)",
      required: false,
      present: hasClaimHistory,
      detail: hasClaimHistory ? `${claimImages.length}건 첨부` : "미첨부 (선택)",
    });

    if (!hasCoverage) {
      missingRequired.push({
        key: "coverage",
        label: "KB/롯데 보장분석 PDF",
        required: true,
        missingKbKind: "coverage",
        reason: "보장분석표가 없으면 실제 가입된 정액특약과 실손 세대를 확인할 수 없어 미청구 보험금을 정확히 찾을 수 없습니다.",
      });
    }
    if (!hasHealth) {
      missingRequired.push({
        key: "health",
        label: "건강e음 상세 진료기록 PDF",
        required: true,
        reason: "건강e음 상세 진료기록이 없으면 진료 내역 기반 미청구 항목을 발굴할 수 없습니다.",
      });
    }
    if (!hasClaimHistory) {
      missingRecommended.push({
        key: "claim_history",
        label: "KB 기청구이력(업계보상력) 이미지",
        required: false,
        missingKbKind: "claim_history",
        reason: "기청구이력 사진이 없으면 이미 청구 완료된 건을 자동 대조하기 어렵습니다. (선택 항목이지만 정확한 분석을 위해 첨부를 권장합니다.)",
      });
    }
  } else if (folder === "보험금_예상_수령액_계산_KB") {
    const explicitCoverage = classified.filter((c) => c.isCoverage);
    const kbClaimHistoryDocs = classified.filter((c) => c.isKbClaimHistory);
    const customerDocs = classified.filter((c) => c.isCustomerDoc);
    const nonKbClaimPdfs = classified.filter((c) => c.isPdf && !c.isKbClaimHistory);
    const allNonKbClaimAreHealth =
      nonKbClaimPdfs.length > 0 && nonKbClaimPdfs.every((c) => c.isHealth);
    const hasCoverage =
      explicitCoverage.length > 0
      || (
        nonKbClaimPdfs.length >= 1
        && !allNonKbClaimAreHealth
        && (customerDocs.length >= 2 || customerDocs.some((c) => c.isImage || c.isExcel))
      );
    const hasClaimRecords = explicitCoverage.length > 0
      ? customerDocs.length > 0
      : (customerDocs.length >= 2 || customerDocs.some((c) => c.isImage || c.isExcel || c.isHealth));

    statusItems.push({
      key: "coverage",
      label: "KB 보장분석 PDF",
      required: true,
      present: hasCoverage,
      detail: explicitCoverage.length
        ? explicitCoverage[0].entry.name
        : hasCoverage
          ? "첨부 확인됨"
          : "미첨부",
    });
    statusItems.push({
      key: "claim_docs",
      label: "고객 진료/치료 기록 · 청구서류",
      required: true,
      present: hasClaimRecords,
      detail: customerDocs.length ? `${customerDocs.length}건 첨부` : "미첨부",
    });
    statusItems.push({
      key: "claim_history",
      label: "KB 업계보상력 (선택)",
      required: false,
      present: kbClaimHistoryDocs.length > 0,
      detail: kbClaimHistoryDocs.length ? `${kbClaimHistoryDocs.length}건 첨부` : "미첨부 (선택)",
    });

    if (!hasCoverage) {
      missingRequired.push({
        key: "coverage",
        label: "KB 보장분석 PDF",
        required: true,
        missingKbKind: "coverage",
        reason: "보장분석 PDF가 없으면 가입 담보와 지급 한도를 계산할 수 없습니다.",
      });
    }
    if (!hasClaimRecords) {
      missingRequired.push({
        key: "claim_docs",
        label: "고객 진료/치료 기록 사진·서류",
        required: true,
        reason: "진료/치료 기록이나 청구 서류(진단서·수술확인서·영수증 등)가 없으면 어떤 사고·질병으로 보험금을 계산할지 판단할 수 없습니다.",
      });
    }
  } else if (folder === "보장분석" || folder === "보장분석표_요약_KB") {
    const onlyHealth =
      classified.length > 0
      && classified.every((c) => c.isHealth)
      && !classified.some((c) => c.isCoverage);
    if (onlyHealth) {
      wrongFileWarnings.push({
        key: "wrong_health_in_coverage",
        label: "건강e음/진료기록 파일이 첨부된 것 같습니다",
        required: false,
        missingKbKind: "coverage",
        reason: "보장분석 보고서에는 KB/롯데 보장분석 PDF가 필요합니다. 진료기록만 올리면 보장분석표가 정상 작성되지 않습니다.",
      });
    }
  } else if (folder === "건강이음_고지사항_추출") {
    const onlyCoverage =
      classified.length > 0
      && classified.every((c) => c.isCoverage)
      && !classified.some((c) => c.isHealth);
    if (onlyCoverage) {
      wrongFileWarnings.push({
        key: "wrong_coverage_in_health",
        label: "보장분석 PDF가 첨부된 것 같습니다",
        required: false,
        reason: "고지사항 추출 보고서에는 건강e음 상세 진료기록 PDF가 필요합니다.",
      });
    }
  } else if (MULTI_COMPARE_FOLDERS.has(folder)) {
    if (entries.length < 2) {
      missingRequired.push({
        key: "compare_count",
        label: "비교할 상품 제안서 2개 이상",
        required: true,
        reason: "비교 보고서는 2개 이상의 상품 제안서가 필요합니다. 1개만 첨부된 상태로 진행하면 비교 분석표가 정상적으로 작성되지 않습니다.",
      });
    }
  } else if (folder === "기존_신규_보험_비교") {
    const textVal = String(inputValues?.field_2 ?? "").replace(/\s+/g, "");
    if (textVal.length > 0 && textVal.length < 20) {
      missingRequired.push({
        key: "existing_text_short",
        label: "기존 보험 상세 텍스트 (현재 너무 짧음)",
        required: true,
        reason: "기존 보험 담보 내용이 너무 짧아 신규 상품과의 정확한 비교가 어렵습니다.",
      });
    }
  } else if (folder === "리모델링_구계약_신계약_종합정리") {
    const field1Entries = classified.filter((c) => c.entry.fieldKey === "field_1");
    if (field1Entries.length > 0 && field1Entries.every((c) => c.isHealth && !c.isCoverage)) {
      wrongFileWarnings.push({
        key: "wrong_health_in_remodeling",
        label: "고객 보장분석 PDF란에 진료기록이 첨부된 것 같습니다",
        required: false,
        missingKbKind: "coverage",
        reason: "리모델링 리포트에는 기존 KB/롯데 보장분석 PDF가 필요합니다.",
      });
    }
  }

  const hasWarning =
    missingRequired.length > 0
    || missingRecommended.length > 0
    || wrongFileWarnings.length > 0;

  const summaryMessage = hasWarning
    ? [
        ...missingRequired.map((i) => i.label),
        ...wrongFileWarnings.map((i) => i.label),
        ...missingRecommended.map((i) => i.label),
      ].join(", ")
    : "";

  return {
    folder,
    statusItems,
    missingRequired,
    missingRecommended,
    wrongFileWarnings,
    hasWarning,
    summaryMessage,
  };
}
