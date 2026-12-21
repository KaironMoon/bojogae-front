/* eslint-disable react/prop-types */
import { Alert, Box, Stack } from "@mui/material";
import { formatPetFaxNumber } from "@/services/claim-validation";
import { FaxMemoCard, QuickBankButtons } from "./ClaimGuideDialogs";

const FIELD_GRID = {
  display: "grid",
  gap: 2,
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    sm: "repeat(2, minmax(0, 1fr))",
  },
};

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
  plannerDefaults,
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
          <div className="flex items-center justify-between gap-2 flex-wrap">
            <div>
              <p className="text-xs font-black text-[#121314]">
                팩스 용도 선택 ({petConfig?.name} 펫보험)
              </p>
              <p className="text-[11px] font-semibold text-[#8b95a1]">
                선택한 용도의 전용 팩스번호와 양식에 맞춰 청구서가 생성됩니다.
              </p>
            </div>
            {petConfig?.official_template && (
              <span className="px-2.5 py-0.5 rounded-full bg-primary-soft text-primary border border-emerald-200 text-[10.5px] font-black">
                공식 양식 적용 ({petConfig.pages || 5}쪽: 청구서 + 상세 동의서)
              </span>
            )}
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
            {purposeEntries.map(([code, entry]) => {
              const active = (payload.pet_fax_purpose || "MEDICAL") === code;
              return (
                <button
                  key={code}
                  type="button"
                  aria-busy={busy} disabled={busy}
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
                    {code === "MEDICAL" &&
                    petConfig?.accident_fax_numbers?.질병 &&
                    petConfig?.accident_fax_numbers?.상해 &&
                    petConfig.accident_fax_numbers.질병 !==
                      petConfig.accident_fax_numbers.상해
                      ? `질병 ${formatPetFaxNumber(petConfig.accident_fax_numbers.질병)} · 상해 ${formatPetFaxNumber(petConfig.accident_fax_numbers.상해)}`
                      : `팩스 ${formatPetFaxNumber(entry.fax_number)}`}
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
          {petConfig?.has_contract_number &&
            field("pet_contract_number", "계약번호 / 증권번호 (선택)", {
              placeholder: "예: 1234567890123",
              inputProps: { maxLength: 40 },
            })}
          {petConfig?.has_address_field && (
            <Box sx={{ gridColumn: "1 / -1" }}>
              {field("insured_address", "보호자 주소 (선택)", {
                placeholder: "예: 서울특별시 강남구 테헤란로 123",
                inputProps: { maxLength: 200 },
              })}
            </Box>
          )}
        </Box>
        {guardianFields("insured", "보호자")}
      </div>

      <div className="p-4 rounded-2xl bg-[#f0fdf4] border border-emerald-200 space-y-3">
        <div className="flex items-start justify-between gap-2 flex-wrap">
          <div>
            <h3 className="text-xs font-black text-[#121314]">
              신청자 · 접수 및 보상 안내 수신자
            </h3>
            <p className="text-[11px] font-semibold text-[#4e5968] mt-0.5">
              계약자(보호자) 본인 서명은 그대로 유지되며, 담당 설계사를 선택하면
              청구서에 신청자(접수·보완·보상 안내 수신자)로 설계사 성명과 연락처가
              함께 기재됩니다.
            </p>
          </div>
        </div>
        <div className="flex flex-wrap gap-2">
          {[
            ["insured", "계약자(보호자) 본인"],
            ["planner", "담당 설계사 (신청자·안내 수신)"],
          ].map(([value, label]) => {
            const active = (payload.notice_target || "insured") === value;
            return (
              <button
                key={value}
                type="button"
                aria-busy={busy}
                disabled={busy}
                aria-pressed={active}
                onClick={() => update("notice_target", value)}
                className={`px-3.5 py-2 rounded-xl text-xs font-black border transition-all ${
                  active
                    ? "bg-primary text-white border-primary"
                    : "bg-white text-[#4e5968] border-[#d1d6db] hover:border-primary"
                }`}
              >
                {label}
              </button>
            );
          })}
        </div>
        {payload.notice_target === "planner" && (
          <div className="space-y-2.5 pt-1">
            {(plannerDefaults?.name || plannerDefaults?.phone) && (
              <div className="flex justify-end">
                <button
                  type="button"
                  aria-busy={busy}
                  disabled={busy}
                  onClick={() =>
                    updateMany({
                      ...(plannerDefaults.name
                        ? { planner_name: plannerDefaults.name }
                        : {}),
                      ...(plannerDefaults.phone
                        ? { planner_phone: plannerDefaults.phone }
                        : {}),
                    })
                  }
                  className="px-3 py-1.5 rounded-lg bg-white border border-emerald-300 text-primary text-[11px] font-black hover:bg-emerald-50"
                >
                  내 설계사 정보 채우기
                </button>
              </div>
            )}
            <Box sx={FIELD_GRID}>
              {field("planner_name", "설계사 이름", { required: true })}
              {field("planner_phone", "설계사 연락처", {
                required: true,
                type: "tel",
              })}
            </Box>
          </div>
        )}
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
                  aria-busy={busy} disabled={busy}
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
          {petConfig?.has_registration_number && (
            <div>
              {field("pet_registration_number", "동물등록번호 (선택)", {
                placeholder: "예: 410000000000000",
                inputProps: { maxLength: 30 },
              })}
              <p className="text-[11px] font-semibold text-[#8b95a1] mt-1">
                미등록견인 경우 반려동물 전면·측면 전신 사진 2장을 함께 첨부해
                주세요.
              </p>
            </div>
          )}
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
                      aria-busy={busy} disabled={busy}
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
                      aria-busy={busy} disabled={busy}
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
  onOpenBankPicker,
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
                aria-busy={busy} disabled={busy}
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
        {petConfig?.has_disease_code &&
          !isLiability &&
          field("pet_disease_code", "상병코드 (선택)", {
            placeholder: "예: AU011 (외이염)",
            inputProps: { maxLength: 20 },
          })}
        {petConfig?.has_treatment_amount &&
          !isLiability &&
          field("pet_treatment_amount", "치료비 금액 (선택)", {
            placeholder: "예: 120,000원",
            inputProps: { maxLength: 30 },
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
                  aria-busy={busy} disabled={busy}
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
                  aria-busy={busy} disabled={busy}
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
            <p className="text-[11px] text-[#8b95a1] mt-1" style={{ textAlign: "right" }}>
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
                  aria-busy={busy} disabled={busy}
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
            <p className="text-[11px] text-[#8b95a1] mt-1" style={{ textAlign: "right" }}>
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
          <p className="text-[11px] text-[#8b95a1] mt-1" style={{ textAlign: "right" }}>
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
                  aria-busy={busy} disabled={busy}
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
              <div style={{ gridColumn: "1 / -1" }}>
                <QuickBankButtons
                  selectedBank={payload.bank_name}
                  onSelect={(bank) => update("bank_name", bank)}
                  onOpenAll={onOpenBankPicker}
                  aria-busy={busy} disabled={busy}
                />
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

export function PetAttachmentExtras({ payload, petConfig, update, busy }) {
  const isLiability = payload.pet_fax_purpose === "LIABILITY";
  const checklist = isLiability
    ? [
        "사고 현장·피해 사진 또는 수리/치료 영수증",
        "배상 합의서 또는 손해 입증 내역서",
        "보호자(청구권자) 신분증 사본 및 본인 명의 통장 사본",
        "동물등록증 또는 반려동물 가입 확인서류",
      ]
    : [
        "동물병원 진료비 영수증 (병원 직인/결제 내역 포함)",
        "진료비 세부내역서 (처치·검사·약제 항목 상세)",
        "진단서 또는 진료차트 (초진기록·진단명·상병코드 기재)",
        "보호자(청구권자) 신분증 사본",
        "보험금 수령 통장 사본 (본인 명의)",
        "정부 미등록 반려동물의 경우 전면·측면 전신 사진 2장",
      ];

  return (
    <Stack spacing={2}>
      {petConfig?.fax_receive_guide && (
        <Alert severity="info">{petConfig.fax_receive_guide}</Alert>
      )}
      <div className="p-3.5 rounded-2xl bg-[#f8fafc] border border-[#e6eaee] space-y-1.5">
        <p className="text-xs font-black text-[#121314]">
          펫보험 {isLiability ? "배상용" : "의료용"} 구비서류 체크리스트
        </p>
        <ul
          className="text-[11px] font-semibold text-[#4e5968] space-y-1"
          style={{ listStyleType: "disc", paddingLeft: 16 }}
        >
          {checklist.map((item) => (
            <li key={item}>{item}</li>
          ))}
        </ul>
      </div>

      <FaxMemoCard payload={payload} update={update} busy={busy} isPet />
    </Stack>
  );
}
