import api from "@/services/api-caller";
const base = "/api/v1/crm";
export const crmGet = async (path, params, config) =>
  (await api.get(base + path, params, config)).data;
export const crmPost = async (path, data, config) =>
  (await api.post(base + path, data, config)).data;
export const crmPatch = async (path, data) =>
  (await api.patch(base + path, data)).data;
export const crmPut = async (path, data) =>
  (await api.put(base + path, data)).data;
export const crmDelete = async (path, params) =>
  (await api.delete(base + path, params)).data;
export const crmNearbyEvents = (params) => new EventSource(
  `${api.baseUrl}${base}/nearby-customers/events?${new URLSearchParams(params)}`,
  { withCredentials: true },
);
export const attachmentUrl = (id) =>
  `${api.baseUrl}${base}/attachments/${id}/download`;
export const crmUpload = async (file, target) => {
  const data = new FormData();
  data.append("file", file);
  Object.entries(target).forEach(([key, value]) => {
    if (value) data.append(key, value);
  });
  return crmPost("/attachments", data);
};
const errors = {
  proposal_contract_draft_empty: "제안서에서 보험 상품 정보를 찾지 못했습니다. 제안서 내용을 확인해 주세요.",
  proposal_contract_draft_failed: "계약 정보 자동 입력에 실패했습니다. 잠시 후 다시 시도해 주세요.",
  proposal_contract_draft_size: "제안서가 너무 길거나 비어 있어 자동 입력할 수 없습니다.",
  crm_document_draft_unavailable: "고객에게 연결된 생성 완료 문서의 계약 정보만 불러올 수 있습니다.",
  crm_contract_document_mismatch: "계약에 연결된 고객의 생성 완료 문서를 선택해 주세요.",
  crm_customer_extract_unavailable: "AI 서버에 연결하지 못했습니다. 잠시 후 다시 시도하거나 직접 입력해 주세요.",
  crm_customer_delete_linked: "계약 또는 첨부파일이 연결된 고객이 있어 삭제하지 않았습니다. 연결 정보를 먼저 정리해 주세요.",
  crm_delete_confirmation_required: "고객 영구 삭제 확인이 필요합니다.",
  crm_customer_extract_empty: "고객 정보를 찾지 못했습니다. 텍스트나 이미지를 확인해 주세요.",
  crm_customer_extract_failed: "고객 정보 추출에 실패했습니다. 내용을 확인하고 다시 시도해 주세요.",
  crm_customer_extract_size: "텍스트는 10,000자, 이미지는 20MB까지 첨부할 수 있습니다.",
  crm_archive_confirmation_required: "선택한 고객과 보관 안내를 확인한 뒤 보관해 주세요.",
  crm_contract_archive_confirmation_required: "선택한 계약과 보관 안내를 확인한 뒤 보관해 주세요.",
  crm_contract_delete_confirmation_required: "선택한 계약과 삭제 안내를 확인한 뒤 삭제해 주세요.",
  crm_schema_required:
    "고객·계약관리 DB 준비가 필요합니다. 작성된 SQL의 적용 여부를 확인해 주세요.",
  crm_unavailable: "고객·계약관리가 현재 비활성화되어 있습니다.",
  crm_not_found: "항목을 찾을 수 없거나 접근 권한이 없습니다.",
  crm_version_conflict:
    "다른 곳에서 수정한 내용이 있습니다. 새로고침한 뒤 다시 확인해 주세요.",
  crm_record_archived: "보관된 항목에는 새 기록을 추가할 수 없습니다.",
  crm_group_invalid_customers: "추가할 수 없는 고객이 있습니다. 내고객 목록을 새로고침하고 다시 선택해 주세요.",
  crm_group_member_limit: "한 그룹에는 고객을 최대 10,000명까지 등록할 수 있습니다. 검색 범위를 줄여 주세요.",
  crm_group_duplicate_name: "이미 같은 이름의 고객 그룹이 있습니다.",
  crm_group_split_not_needed: "현재 그룹 인원이 분할 단위 이하라서 나눌 필요가 없습니다. 분할 단위를 줄여 주세요.",
  crm_group_split_too_many_groups: "한 번에 최대 100개 그룹까지만 분할할 수 있습니다. 분할 단위를 키워 주세요.",
  crm_group_split_name_too_long: "분할된 그룹 이름이 100자를 초과합니다. 이름 접두사를 짧게 입력해 주세요.",
  crm_kakao_name_duplicate: "이미 사용 중인 카톡대화명입니다. 다른 대화명으로 수정해 주세요.",
  crm_contract_customer_mismatch: "이 고객에게 연결된 계약을 선택해 주세요.",
  crm_origin_immutable: "기존 보험·신규 계약 등록 구분은 변경할 수 없습니다.",
  crm_use_status_event: "계약 상태와 성립일은 상태 변경에서 수정해 주세요.",
  crm_invalid_transition:
    "허용되지 않는 상태 변경입니다. 정정이 필요하면 정정 항목을 선택해 주세요.",
  crm_place_search_unavailable:
    "장소명 검색 설정이 준비되지 않았습니다. 검색 API 키와 백엔드 재시작 여부를 확인해 주세요.",
  crm_place_search_budget_exhausted:
    "장소명 검색의 무료 사용 한도에 도달했습니다. 주소 입력이나 지도 선택을 이용해 주세요.",
  crm_maps_unavailable:
    "지도 설정이 준비되지 않았습니다. 주소 입력과 목록은 계속 사용할 수 있습니다.",
  crm_map_budget_exhausted:
    "지도 검색 사용 한도에 도달했습니다. 잠시 후 다시 확인해 주세요.",
  crm_maps_provider_error:
    "주소 검색을 완료하지 못했습니다. 주소를 확인해 주세요.",
  crm_narrow_search: "검색 대상이 많습니다. 반경이나 필터를 좁혀 주세요.",
  crm_attachment_size: "첨부파일은 10MB 이하로 선택해 주세요.",
  crm_attachment_type: "PDF, PNG, JPG 파일만 첨부할 수 있습니다.",
  crm_document_vault_size: "문서 파일은 50MB 이하만 업로드할 수 있습니다.",
  crm_document_vault_type: "PDF, PNG, JPG 파일만 고객 문서함에 저장할 수 있습니다.",
  crm_document_vault_invalid_pdf: "유효한 PDF 파일이 아닙니다. 파일을 확인해 주세요.",
  crm_document_vault_not_found: "고객 문서를 찾을 수 없거나 삭제되었습니다.",
  crm_import_mapping_confirmation_required: "매핑된 고객 데이터 샘플을 확인하고 가져오기 방식에 동의해 주세요.",
  crm_import_review_required:
    "가져올 내용을 검토한 뒤 확인 항목을 선택해 주세요.",
  crm_import_file_size: "2MB 이하의 파일을 선택해 주세요.",
  crm_import_file_type: "엑셀(.xlsx), CSV, HTML 또는 이미지(PNG·JPEG·WebP)를 선택해 주세요.",
  crm_import_invalid_file: "파일을 읽지 못했습니다. 지원되는 형식의 파일인지 확인해 주세요.",
  crm_import_invalid_headers: "제목 행과 열 구성을 확인해 주세요. 최대 30열까지 가져올 수 있습니다.",
  crm_import_duplicate_mapping: "여러 열을 같은 저장 항목에 연결할 수 없습니다. 하나를 선택하고 나머지는 가져오지 않음으로 설정해 주세요.",
  crm_import_invalid_mapping: "저장 항목 연결을 확인해 주세요.",
  crm_import_invalid_transform: "값 처리 함수를 적용할 수 없습니다. 항목 연결에서 함수 적용을 해제해 주세요.",
  crm_import_row_needs_review: "변환에 실패한 고객이 포함되어 있습니다. 해당 고객의 정보를 수정하거나 등록 선택을 해제해 주세요.",
  crm_import_formula_unsupported: "엑셀 수식은 가져올 수 없습니다. 수식 결과를 값으로 붙여넣은 뒤 올려 주세요.",
  crm_import_html_unsupported:
    "지원하는 고객 데이터 형식이 없습니다. 표를 탭 구분 텍스트로 붙여넣어 주세요.",
  crm_import_invalid_image: "읽을 수 있는 PNG·JPEG·WebP 단일 이미지를 선택해 주세요. 최대 2,000만 화소까지 지원합니다.",
  crm_import_extraction_not_configured: "HTML·이미지 추출을 위한 OpenAI 설정이 준비되지 않았습니다.",
  crm_import_extraction_timeout: "추출 시간이 초과되었습니다. 표를 더 작게 나누어 다시 시도해 주세요.",
  crm_import_extraction_failed: "HTML·이미지를 추출하지 못했습니다. 원본을 확인하거나 CSV로 변환해 올려 주세요.",
  crm_import_extraction_incomplete: "표 전체를 추출하지 못했습니다. 고객 표 하나만 포함하도록 파일을 나누어 다시 올려 주세요.",
  crm_import_extraction_invalid: "추출된 표의 열 구성이 올바르지 않습니다. 원본을 확인하거나 CSV로 변환해 올려 주세요.",
  crm_import_row_limit: "한 번에 1~5,000행을 가져올 수 있습니다.",
  crm_contract_import_file_size: "10MB 이하의 엑셀 또는 CSV 파일을 선택해 주세요.",
  crm_contract_import_missing_columns: "보험사, 상품명 열을 연결해 주세요.",
  crm_contract_import_invalid_selection: "선택한 계약 항목을 다시 확인해 주세요.",
  crm_contract_import_row_needs_review: "고객 매칭이 완료되지 않았거나 입력 오류가 있는 계약이 포함되어 있습니다. 해당 행을 확인해 주세요.",
  crm_contract_import_no_unmatched: "다운로드할 미매칭 계약이 없습니다.",
  crm_export_password_invalid: "엑셀 비밀번호는 공백 없이 8~64자이며, 영문·숫자·특수문자 중 2종 이상을 조합해 주세요.",
  crm_export_empty: "다운로드할 고객이 없습니다. 필터나 선택 항목을 확인해 주세요.",
  crm_export_too_many_rows: "한 번에 최대 10,000명까지 다운로드할 수 있습니다. 필터로 범위를 나누어 주세요.",
  crm_coverage_pdf_not_found: "이 고객에게 연결된 KB·롯데 보장분석 PDF가 없습니다. 고객 문서함에 보장분석 PDF를 먼저 올리거나 보장분석 보고서를 생성해 주세요.",
};
export const residentNumberHelp = "주민번호는 앞 6자리 또는 앞 6자리와 뒤 첫 1자리를 입력해 주세요. 예: 850307-1";

export function crmError(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail))
    return detail
      .map((v) => v.type === "string_pattern_mismatch" && v.loc?.at(-1) === "resident_number"
        ? residentNumberHelp
        : `${v.loc?.slice(1).join(".")}: ${v.msg}`)
      .join(" / ");
  return (
    errors[detail] ||
    (error.response?.status === 422
      ? "입력한 항목을 확인해 주세요."
      : "처리하지 못했습니다. 잠시 후 다시 시도해 주세요.")
  );
}

export const crmDeleteCustomers = async (customers) =>
  (await api.delete(base + "/customers/bulk", undefined, { data: { customers, confirmed: true } })).data;

export const crmContractDeletePreview = async (contracts) =>
  crmPost("/contracts/delete-preview", { contracts });

export const crmDeleteContracts = async (contracts) =>
  (await api.delete(base + "/contracts/bulk", undefined, { data: { contracts, confirmed: true } })).data;

export const crmSyncContractsFromCoverage = async (customerId, documentId = null) =>
  crmPost(
    `/customers/${customerId}/contracts/sync-from-coverage`,
    documentId ? { document_id: documentId } : {},
  );

export const crmTerminateContract = async (
  contract,
  occurredDate,
  reason = "리모델링 해지 (고객 보험 지갑 숨김)",
) => {
  if (contract.origin === "NEW" && contract.progress !== "ESTABLISHED") {
    return crmPost(`/contracts/${contract.id}/status-events`, {
      version: contract.version,
      progress: "WITHDRAWN",
      maintenance: "UNKNOWN",
      establishment_date: contract.establishment_date || null,
      occurred_date: occurredDate,
      reason,
      correction: true,
    });
  }
  return crmPost(`/contracts/${contract.id}/status-events`, {
    version: contract.version,
    progress: contract.origin === "EXISTING" ? null : contract.progress,
    maintenance: "TERMINATED",
    establishment_date: contract.establishment_date || null,
    occurred_date: occurredDate,
    reason,
    correction: false,
  });
};

export const crmRestoreContract = async (
  contract,
  occurredDate,
  reason = "계약 유지 복원",
) => {
  const isPendingNew = contract.origin === "NEW" && contract.progress !== "ESTABLISHED";
  return crmPost(`/contracts/${contract.id}/status-events`, {
    version: contract.version,
    progress:
      contract.origin === "EXISTING"
        ? null
        : contract.progress === "WITHDRAWN"
          ? "APPLIED"
          : contract.progress,
    maintenance: isPendingNew ? "UNKNOWN" : "ACTIVE",
    establishment_date: contract.establishment_date || null,
    occurred_date: occurredDate,
    reason,
    correction: true,
  });
};

export async function crmDownloadUnmatchedContracts(jobId, fallbackFilename = "보조개_계약_미매칭.xlsx") {
  let response;
  try {
    response = await api.get(`${base}/contract-imports/${jobId}/unmatched.xlsx`, undefined, {
      responseType: "blob",
      timeout: 120000,
    });
  } catch (error) {
    if (error?.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        error.response.data = JSON.parse(text);
      } catch {
        /* Fall back to generic crmError message */
      }
    }
    throw error;
  }

  const disposition = response.headers?.["content-disposition"] || "";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  let filename = fallbackFilename;
  if (utf8Match?.[1]) {
    try {
      filename = decodeURIComponent(utf8Match[1].trim());
    } catch {
      filename = fallbackFilename;
    }
  } else if (plainMatch?.[1]) {
    filename = plainMatch[1].trim();
  }

  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
}

export async function crmExportCustomersXlsx(payload, fallbackFilename = "보조개_내고객.xlsx") {
  let response;
  try {
    response = await api.post(`${base}/customers/export.xlsx`, payload, {
      responseType: "blob",
      timeout: 120000,
    });
  } catch (error) {
    if (error?.response?.data instanceof Blob) {
      try {
        const text = await error.response.data.text();
        error.response.data = JSON.parse(text);
      } catch {
        /* Fall back to generic crmError message */
      }
    }
    throw error;
  }

  const disposition = response.headers?.["content-disposition"] || "";
  const utf8Match = disposition.match(/filename\*=UTF-8''([^;]+)/i);
  const plainMatch = disposition.match(/filename="?([^";]+)"?/i);
  let filename = fallbackFilename;
  if (utf8Match?.[1]) {
    try {
      filename = decodeURIComponent(utf8Match[1].trim());
    } catch {
      filename = fallbackFilename;
    }
  } else if (plainMatch?.[1]) {
    filename = plainMatch[1].trim();
  }

  const blobUrl = URL.createObjectURL(response.data);
  const link = document.createElement("a");
  link.href = blobUrl;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(blobUrl), 1000);
  return { filename };
}

export const crmDocumentVaultFileUrl = (docId, disposition = "inline") =>
  `${api.baseUrl}${base}/document-vault/${docId}/file?disposition=${encodeURIComponent(disposition)}`;

export const crmDocumentVaultList = async (params) =>
  crmGet("/document-vault", params);

export const crmDocumentVaultUpload = async ({
  file,
  title = "",
  customerId = null,
  customerName = "",
  memo = "",
}) => {
  const data = new FormData();
  data.append("file", file);
  if (title) data.append("title", title);
  if (customerId) data.append("customer_id", String(customerId));
  if (customerName) data.append("customer_name", customerName);
  if (memo) data.append("memo", memo);
  return crmPost("/document-vault/upload", data, { timeout: 120000 });
};

export const crmDocumentVaultFetchBlob = async (docId) =>
  (
    await api.get(`${base}/document-vault/${docId}/file`, { disposition: "inline" }, {
      responseType: "blob",
      timeout: 120000,
    })
  ).data;

export const crmDocumentVaultUpdate = async (docId, payload) =>
  crmPatch(`/document-vault/${docId}`, payload);

export const crmDocumentVaultDelete = async (docId) =>
  crmDelete(`/document-vault/${docId}`);
