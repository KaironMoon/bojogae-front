/* eslint-disable react/prop-types */
import { Alert, Box, MenuItem, Stack } from "@mui/material";

const FIELD_GRID = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
  },
};

const QUICK_BANKS = [
  "국민은행",
  "신한은행",
  "우리은행",
  "하나은행",
  "NH농협",
  "기업은행",
  "카카오뱅크",
  "토스뱅크",
  "케이뱅크",
  "새마을금고",
  "우체국",
];

export function formatPetFaxNumber(number) {
  const digits = String(number || "").replace(/\D/g, "");
  if (!digits) return "";
  if (digits.startsWith("02") && (digits.length === 9 || digits.length === 10)) {
    return `02-${digits.slice(2, -4)}-${digits.slice(-4)}`;
  }
  if (digits.length >= 10 && digits.length <= 12) {
    const prefix = digits.startsWith("050") ? 4 : 3;
    return `${digits.slice(0, prefix)}-${digits.slice(prefix, -4)}-${digits.slice(-4)}`;
  }
  return digits;
}

export function PetStep2Fields({
  payload,
  petConfig,
  field,
  fieldErrors,
  update,
  updateMany,
  busy,
  guardianFields,
  customerNotice,
  onClearCustomerNotice,
}) {
  const petFields = petConfig?.pet_fields || [
    "name",
    "gender",
    "neutered",
    "age",
    "breed",
  ];
  const purposes = petConfig?.fax_purposes || {};
  const purposeEntries = Object.entries(purposes);
  const receiptTypes = petConfig?.receipt_types?.length
    ? petConfig.receipt_types
    : ["신규", "추가"];

  return (
    <Stack spacing={2.5}>
      {customerNotice && (
        <Alert severity="info" onClose={onClearCustomerNotice}>
          {customerNotice}
        </Alert>
      )}

      {purposeEntries.length > 0 && (
        <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-2.5">
          <div>
            <p className="text-xs font-black text-[#121314]">
              팩스 용도 선택 ({petConfig?.name} 펫보험)
            </p>
            <p className="text-[11px] font-semibold text-[#8b95a1]">
              선택한 용도의 전용 팩스번호와 양식에 맞춰 청구서가 생성됩니다.
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {purposeEntries.map(([code, entry]) => {
              const active = (payload.pet_fax_purpose || "MEDICAL") === code;
              return (
                <button
                  key={code}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => {
                    const nextAccident =
                      code === "LIABILITY"
                        ? petConfig?.liability_accident_types?.[0] || "배상"
                        : petConfig?.accident_types?.[0] || "질병";
                    updateMany({
                      pet_fax_purpose: code,
                      accident_type: nextAccident,
                      pet_coverages: [],
                    });
                  }}
                  className={`p-3 rounded-xl border text-left transition-all ${
                    active
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-[#121314] border-[#d1d6db] hover:border-primary"
                  }`}
                >
                  <div className="text-xs font-black">{entry.label}</div>
                  <div
                    className={`text-[11px] font-bold mt-0.5 ${active ? "text-white/90" : "text-[#8b95a1]"}`}
                  >
                    팩스 {formatPetFaxNumber(entry.fax_number)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2.5">
        <h3 className="text-xs font-black text-[#121314]">
          계약자 (반려동물 보호자) 정보
        </h3>
        <Box sx={FIELD_GRID}>
          {field("insured_name", "보호자 이름", {
            required: true,
            inputProps: { maxLength: 40 },
          })}
          {field("insured_id", "보호자 주민등록번호", {
            required: true,
            placeholder: "앞 6자리-뒤 7자리",
            inputProps: { pattern: "[0-9]{6}-?[0-9]{7}", maxLength: 14 },
          })}
          {field("insured_phone", "보호자 휴대전화", {
            required: true,
            type: "tel",
          })}
          {field("notice_target", "보상 안내를 받을 사람", {
            select: true,
            children: [
              <MenuItem key="insured" value="insured">
                계약자(반려동물 보호자)
              </MenuItem>,
              <MenuItem key="planner" value="planner">
                설계사
              </MenuItem>,
            ],
          })}
        </Box>
        {payload.notice_target === "planner" && (
          <Box sx={FIELD_GRID}>
            {field("planner_name", "설계사 이름", { required: true })}
            {field("planner_phone", "설계사 연락처", {
              required: true,
              type: "tel",
            })}
          </Box>
        )}
        {guardianFields("insured", "보호자")}
      </div>

      {petConfig?.has_receipt_type && (
        <div className="space-y-2">
          <p className="text-xs font-black text-[#121314]">접수종류</p>
          <div className="flex flex-wrap gap-2">
            {receiptTypes.map((type) => {
              const active = (payload.pet_receipt_type || "신규") === type;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => update("pet_receipt_type", type)}
                  className={`px-4 py-2 rounded-xl text-xs font-black border ${
                    active
                      ? "bg-[#121314] text-white border-[#121314]"
                      : "bg-white text-[#4e5968] border-[#d1d6db]"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-3">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <h3 className="text-xs font-black text-[#121314]">
            반려동물 정보 *
          </h3>
          {petConfig?.claim_limit_note && (
            <span className="text-[11px] font-bold text-[#8b95a1]">
              {petConfig.claim_limit_note}
            </span>
          )}
        </div>
        <Box sx={FIELD_GRID}>
          {field("pet_name", "반려동물 이름", {
            required: true,
            placeholder: "예: 보리",
            inputProps: { maxLength: 40 },
          })}
          {field("pet_breed", "반려동물 품종", {
            required: true,
            placeholder: "예: 말티즈, 코리안숏헤어",
            inputProps: { maxLength: 50 },
          })}
          {petFields.includes("birth_date") &&
            field("pet_birth_date", "반려동물 생년월일", {
              type: "date",
            })}
          {petFields.includes("age") &&
            field("pet_age", "반려동물 나이 (세)", {
              placeholder: "숫자만 입력 (예: 4)",
              inputProps: { maxLength: 3, inputMode: "numeric" },
            })}
          {petFields.includes("coat_color") &&
            field("pet_coat_color", "모색 (털 색상)", {
              placeholder: "예: 크림색, 갈색",
              inputProps: { maxLength: 30 },
            })}
        </Box>

        <div className="flex flex-wrap gap-4 pt-1">
          {petFields.includes("gender") && (
            <div className="space-y-1.5">
              <p className="text-xs font-black text-[#121314]">성별</p>
              <div className="flex gap-1.5">
                {["남아", "여아"].map((gender) => {
                  const active = (payload.pet_gender || "남아") === gender;
                  return (
                    <button
                      key={gender}
                      type="button"
                      disabled={busy}
                      aria-pressed={active}
                      onClick={() => update("pet_gender", gender)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                        active
                          ? "bg-primary text-white border-primary"
                          : "bg-white text-[#4e5968] border-[#d1d6db]"
                      }`}
                    >
                      {gender}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {petFields.includes("neutered") && (
            <div className="space-y-1.5">
              <p className="text-xs font-black text-[#121314]">중성화 여부</p>
              <div className="flex gap-1.5">
                {["아니오", "예"].map((status) => {
                  const active = (payload.pet_neutered || "아니오") === status;
                  return (
                    <button
                      key={status}
                      type="button"
                      disabled={busy}
                      aria-pressed={active}
                      onClick={() => update("pet_neutered", status)}
                      className={`px-3.5 py-1.5 rounded-xl text-xs font-bold border ${
                        active
                          ? "bg-primary text-white border-primary"
                          : "bg-white text-[#4e5968] border-[#d1d6db]"
                      }`}
                    >
                      {status}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>

      {petConfig?.has_vet_fields && payload.pet_fax_purpose !== "LIABILITY" && (
        <div className="p-4 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-3">
          <h3 className="text-xs font-black text-[#121314]">
            수의사 정보 ({petConfig.name} 의료용 선택 항목)
          </h3>
          <Box sx={FIELD_GRID}>
            {field("pet_vet_name", "담당 수의사명", {
              placeholder: "수의사 성명",
              inputProps: { maxLength: 40 },
            })}
            {field("pet_vet_phone", "수의사/병원 연락처", {
              type: "tel",
              placeholder: "02-1234-5678",
            })}
          </Box>
        </div>
      )}

      <label className="flex items-start gap-2 text-xs font-bold text-[#121314] cursor-pointer">
        <input
          type="checkbox"
          className="accent-[#03c75a] w-4 h-4 mt-0.5 shrink-0"
          checked={payload.consent}
          disabled={busy}
          onChange={(e) => update("consent", e.target.checked)}
        />
        <span>
          [필수] 개인(신용)정보 수집·이용, 제3자 제공 및 대면 서명 절차 안내를
          확인했습니다.
        </span>
      </label>
      {fieldErrors.consent && (
        <p className="text-xs text-[#f04452]">{fieldErrors.consent}</p>
      )}
    </Stack>
  );
}

export function PetStep3Fields({
  payload,
  petConfig,
  field,
  fieldErrors,
  update,
  updateMany,
  busy,
  requiresManualAccount,
}) {
  const isLiability = payload.pet_fax_purpose === "LIABILITY";
  const accidentTypes = isLiability
    ? petConfig?.liability_accident_types?.length
      ? petConfig.liability_accident_types
      : ["배상"]
    : petConfig?.accident_types?.length
      ? petConfig.accident_types
      : ["질병", "상해", "배상"];
  const coverages = isLiability
    ? petConfig?.liability_coverages || []
    : petConfig?.medical_coverages || [];
  const descMax = petConfig?.desc_max_length || 500;
  const accountTypes = petConfig?.account_types?.length
    ? petConfig.account_types
    : ["일반"];
  const activeAccountType = accountTypes.includes(payload.pet_account_type)
    ? payload.pet_account_type
    : accountTypes[0];

  function toggleCoverage(name) {
    const current = payload.pet_coverages || [];
    update(
      "pet_coverages",
      current.includes(name)
        ? current.filter((item) => item !== name)
        : [...current, name],
    );
  }

  return (
    <Stack spacing={2.5}>
      <div>
        <p className="text-xs font-black mb-2">사고 유형 *</p>
        <div className="flex flex-wrap gap-2">
          {accidentTypes.map((type) => {
            const active = payload.accident_type === type;
            return (
              <button
                key={type}
                type="button"
                disabled={busy}
                aria-pressed={active}
                onClick={() => update("accident_type", type)}
                className={`px-3.5 py-2 rounded-xl text-xs font-bold ${
                  active
                    ? "bg-primary text-white"
                    : "bg-[#f4f6f8] text-[#4e5968]"
                }`}
              >
                {type}
              </button>
            );
          })}
        </div>
      </div>

      <Box sx={FIELD_GRID}>
        {field("accident_date", "사고일 / 최초 진료일", {
          type: "date",
          required: true,
        })}
        {petConfig?.has_accident_time &&
          field("pet_accident_time", "발생 시각", {
            placeholder: "예: 14:30",
            inputProps: { maxLength: 10 },
          })}
        {petConfig?.has_hospital_field &&
          field("hospital_name", "방문한 동물병원명", {
            placeholder: "예: 해피동물병원",
            inputProps: { maxLength: 100 },
          })}
        {petConfig?.has_diagnosis_field &&
          field("pet_diagnosis", "진단명", {
            placeholder: "예: 외이염, 슬개골 탈구",
            inputProps: { maxLength: 100 },
          })}
        {petConfig?.has_treatment_fields &&
          !isLiability &&
          field("pet_treatment_date", "치료 일자", {
            type: "date",
          })}
      </Box>

      {coverages.length > 0 && (
        <div className="space-y-2">
          <p className="text-xs font-black text-[#121314]">
            청구 담보 (중복 선택 가능)
          </p>
          <div className="flex flex-wrap gap-1.5">
            {coverages.map((cov) => {
              const active = (payload.pet_coverages || []).includes(cov);
              return (
                <button
                  key={cov}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => toggleCoverage(cov)}
                  className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${
                    active
                      ? "bg-primary-soft text-primary border-primary"
                      : "bg-white text-[#4e5968] border-[#d1d6db]"
                  }`}
                >
                  {cov}
                </button>
              );
            })}
          </div>
        </div>
      )}

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-black text-[#121314]">사고 장소</p>
          <div className="flex gap-1.5">
            {[
              ["ATTACH", "자료 첨부"],
              ["DIRECT", "직접 입력"],
            ].map(([mode, label]) => {
              const active = (payload.pet_location_mode || "ATTACH") === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() =>
                    updateMany({
                      pet_location_mode: mode,
                      ...(mode === "ATTACH"
                        ? { pet_accident_location: "" }
                        : {}),
                    })
                  }
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    active
                      ? "bg-[#121314] text-white border-[#121314]"
                      : "bg-white text-[#4e5968] border-[#d1d6db]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        {(payload.pet_location_mode || "ATTACH") === "DIRECT" ? (
          <div>
            {field("pet_accident_location", "사고 장소 직접 입력", {
              placeholder: "예: 자택, 인근 산책로, 동물병원 등 (최대 50자)",
              inputProps: { maxLength: 50 },
            })}
            <p className="text-[11px] text-[#8b95a1] mt-1 text-right">
              {(payload.pet_accident_location || "").length} / 50자
            </p>
          </div>
        ) : (
          <p className="text-[11px] font-semibold text-[#8b95a1] bg-[#f8fafc] px-3 py-2 rounded-xl border border-[#e6eaee]">
            사고 장소는 첨부서류로 대체하여 청구서에 ‘자료 첨부’로 표기됩니다.
          </p>
        )}
      </div>

      <div className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <p className="text-xs font-black text-[#121314]">사고 경위 / 증상</p>
          <div className="flex gap-1.5">
            {[
              ["DIRECT", "직접 입력"],
              ["ATTACH", "자료 첨부"],
            ].map(([mode, label]) => {
              const active = (payload.pet_desc_mode || "DIRECT") === mode;
              return (
                <button
                  key={mode}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => update("pet_desc_mode", mode)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                    active
                      ? "bg-[#121314] text-white border-[#121314]"
                      : "bg-white text-[#4e5968] border-[#d1d6db]"
                  }`}
                >
                  {label}
                </button>
              );
            })}
          </div>
        </div>
        {(payload.pet_desc_mode || "DIRECT") === "DIRECT" ? (
          <div>
            {field(
              "accident_description",
              `진단·사고 경위 (최대 ${descMax}자)`,
              {
                multiline: true,
                minRows: 3,
                required: true,
                placeholder:
                  "진료 받은 증상이나 사고 경위를 간략히 입력해 주세요.",
                inputProps: { maxLength: descMax },
              },
            )}
            <p className="text-[11px] text-[#8b95a1] mt-1 text-right">
              {(payload.accident_description || "").length} / {descMax}자
            </p>
          </div>
        ) : (
          <p className="text-[11px] font-semibold text-[#8b95a1] bg-[#f8fafc] px-3 py-2 rounded-xl border border-[#e6eaee]">
            사고 경위는 첨부된 진료차트/진단서로 갈음하여 ‘자료 첨부’로
            표기됩니다.
          </p>
        )}
      </div>

      {petConfig?.has_treatment_fields && !isLiability && (
        <div>
          {field("pet_treatment_details", "치료 내용 (최대 500자)", {
            multiline: true,
            minRows: 2,
            placeholder: "처치·투약·수술 등 주요 치료 내용을 입력해 주세요.",
            inputProps: { maxLength: 500 },
          })}
          <p className="text-[11px] text-[#8b95a1] mt-1 text-right">
            {(payload.pet_treatment_details || "").length} / 500자
          </p>
        </div>
      )}

      {petConfig?.has_liability_victim && isLiability && (
        <div className="p-4 rounded-2xl bg-[#fffbeb] border border-[#fde68a] space-y-3">
          <h3 className="text-xs font-black text-[#92400e]">
            배상 피해자 정보 (배상용)
          </h3>
          <Box sx={FIELD_GRID}>
            {field("pet_victim_name", "피해자 성명", {
              placeholder: "최대 10자",
              inputProps: { maxLength: 20 },
            })}
            {field("pet_victim_phone", "피해자 연락처", {
              type: "tel",
              placeholder: "010-0000-0000",
            })}
            {field("pet_victim_damage", "손해(피해) 내역", {
              placeholder: "예: 타인 반려견 교상 치료비 등",
              inputProps: { maxLength: 100 },
              sx: { gridColumn: "1 / -1" },
            })}
          </Box>
        </div>
      )}

      <div className="space-y-3">
        <div>
          <p className="text-xs font-black text-[#121314] mb-2">
            보험금 수령 계좌 방식 *
          </p>
          <div className="flex flex-wrap gap-2">
            {accountTypes.map((type) => {
              const active = activeAccountType === type;
              return (
                <button
                  key={type}
                  type="button"
                  disabled={busy}
                  aria-pressed={active}
                  onClick={() => update("pet_account_type", type)}
                  className={`px-3.5 py-2 rounded-xl text-xs font-bold border ${
                    active
                      ? "bg-primary text-white border-primary"
                      : "bg-white text-[#4e5968] border-[#d1d6db]"
                  }`}
                >
                  {type}
                </button>
              );
            })}
          </div>
        </div>

        {activeAccountType === "기지급계좌" && (
          <Alert severity="warning">
            기지급 계좌 선택 시 보험사 심사에 따라 계좌 확인 보완 요청이 발생할
            수 있습니다.
          </Alert>
        )}
        {activeAccountType === "자동이체" && (
          <Alert severity="info">
            보험료 납부 중인 기존 자동이체 계좌로 보험금을 수령합니다.
          </Alert>
        )}

        {(activeAccountType === "일반" || requiresManualAccount) &&
          activeAccountType === "일반" && (
            <Box className="claim-bank-card" sx={FIELD_GRID}>
              <h3
                className="text-xs font-black text-[#121314]"
                style={{ gridColumn: "1 / -1" }}
              >
                보험금 수령 계좌 정보 *
              </h3>
              <div
                className="flex flex-wrap gap-1.5"
                style={{ gridColumn: "1 / -1" }}
              >
                {QUICK_BANKS.map((bank) => (
                  <button
                    key={bank}
                    type="button"
                    disabled={busy}
                    onClick={() => update("bank_name", bank)}
                    className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border ${
                      payload.bank_name === bank
                        ? "bg-primary-soft text-primary border-primary"
                        : "bg-white text-[#4e5968] border-[#e6eaee]"
                    }`}
                  >
                    {bank}
                  </button>
                ))}
              </div>
              {field("bank_name", "은행명", { required: true })}
              {field("account_number", "계좌번호 (숫자)", {
                required: true,
                inputProps: { maxLength: 30 },
              })}
              {field("account_holder", "예금주", { required: true })}
              {petConfig?.has_holder_ssn &&
                field("pet_account_holder_id", "예금주 주민등록번호 (선택)", {
                  placeholder: "6자리-7자리",
                  inputProps: { maxLength: 14 },
                })}
            </Box>
          )}
      </div>

      {fieldErrors.pet_account_type && (
        <p className="text-xs text-[#f04452]">{fieldErrors.pet_account_type}</p>
      )}
    </Stack>
  );
}

export function PetAttachmentExtras({ payload, update, busy }) {
  const isLiability = payload.pet_fax_purpose === "LIABILITY";
  const checklist = isLiability
    ? [
        "사고 현장·피해 사진 또는 수리/치료 영수증",
        "배상 합의서 또는 손해 입증 내역서",
        "동물등록증 또는 반려동물 가입 확인서류",
      ]
    : [
        "동물병원 진료비 영수증 (병원 직인/결제 내역 포함)",
        "진료비 세부내역서 (처치·검사·약제 항목 상세)",
        "진단서 또는 진료차트 (초진기록·진단명 기재)",
        "동물등록증 또는 반려동물 식별 자료 (보험사 요청 시)",
      ];

  function applyMemoTemplate(kind) {
    const petName = payload.pet_name || "반려동물";
    const ownerName = payload.insured_name || "보호자";
    let text = "";
    if (kind === "planner") {
      const planner =
        [payload.planner_name, payload.planner_phone]
          .filter(Boolean)
          .join(" / ") || "담당 설계사";
      text = `담당 설계사(${planner})입니다. ${petName}(보호자 ${ownerName}) 펫보험 청구 서류 검토 후 보완사항이 있으면 회신 부탁드립니다.`;
    } else {
      text = `첨부서류가 많아 분할 발송합니다. ${petName}(보호자 ${ownerName}) 청구 건으로 합산 검토 부탁드립니다.`;
    }
    update("fax_memo", text.slice(0, 150));
  }

  return (
    <Stack spacing={2}>
      <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-1.5">
        <p className="text-xs font-black text-[#121314]">
          펫보험 {isLiability ? "배상용" : "의료용"} 구비서류 체크리스트
        </p>
        <ul className="text-[11px] font-semibold text-[#4e5968] space-y-1 list-disc pl-4">
          {checklist.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <div className="p-3.5 rounded-2xl bg-white border border-[#e6eaee] space-y-2">
        <div className="flex items-center justify-between gap-2 flex-wrap">
          <label
            htmlFor="claim-fax-memo"
            className="text-xs font-black text-[#121314]"
          >
            팩스용 메모 첨부 (선택 · 청구서 별지로 포함)
          </label>
          <span className="text-[11px] font-bold text-[#8b95a1]">
            {(payload.fax_memo || "").length} / 150자
          </span>
        </div>
        <div className="flex flex-wrap gap-1.5">
          <button
            type="button"
            disabled={busy}
            onClick={() => applyMemoTemplate("planner")}
            className="px-2.5 py-1 rounded-lg bg-[#f4f6f8] hover:bg-primary-soft text-[#121314] text-[11px] font-bold"
          >
            + 담당 설계사 안내 메모
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => applyMemoTemplate("split")}
            className="px-2.5 py-1 rounded-lg bg-[#f4f6f8] hover:bg-primary-soft text-[#121314] text-[11px] font-bold"
          >
            + 분할 발송 안내 메모
          </button>
        </div>
        <textarea
          id="claim-fax-memo"
          rows={2}
          maxLength={150}
          disabled={busy}
          value={payload.fax_memo || ""}
          onChange={(e) => update("fax_memo", e.target.value)}
          placeholder="보상팀 담당자에게 전달할 메모를 입력하면 PDF에 메모 페이지가 함께 생성됩니다."
          className="claim-input w-full px-3 py-2 rounded-xl border border-[#d1d6db] bg-white text-xs font-bold outline-none focus:border-primary"
        />
      </div>
    </Stack>
  );
}
