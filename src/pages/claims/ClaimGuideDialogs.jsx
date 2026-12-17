/* eslint-disable react/prop-types */
import { useState } from "react";
import {
  Alert,
  Box,
  Button,
  Chip,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import CloseIcon from "@mui/icons-material/Close";
import SearchIcon from "@mui/icons-material/Search";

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

const ALL_FINANCIAL_INSTITUTIONS = {
  은행: [
    "국민은행",
    "신한은행",
    "우리은행",
    "하나은행",
    "NH농협은행",
    "IBK기업은행",
    "카카오뱅크",
    "토스뱅크",
    "케이뱅크",
    "SC제일은행",
    "한국씨티은행",
    "Sh수협은행",
    "KDB산업은행",
    "부산은행",
    "iM뱅크(대구은행)",
    "경남은행",
    "광주은행",
    "전북은행",
    "제주은행",
    "농축협(단위농협)",
    "HSBC은행",
    "도이치은행",
    "뱅크오브아메리카",
    "JP모간체이스",
    "BNP파리바은행",
    "중국공상은행",
    "중국건설은행",
    "중국은행",
    "교통은행",
  ],
  증권: [
    "미래에셋증권",
    "삼성증권",
    "한국투자증권",
    "NH투자증권",
    "KB증권",
    "키움증권",
    "신한투자증권",
    "하나증권",
    "메리츠증권",
    "대신증권",
    "토스증권",
    "카카오페이증권",
    "한화투자증권",
    "유안타증권",
    "유진투자증권",
    "하이투자증권(iM증권)",
    "현대차증권",
    "IBK투자증권",
    "교보증권",
    "SK증권",
    "DB금융투자",
    "BNK투자증권",
    "LS증권",
    "다올투자증권",
    "케이프투자증권",
    "상상인증권",
    "부국증권",
    "신영증권",
    "리딩투자증권",
    "코리아에셋투자증권",
    "우리투자증권",
    "넥스트증권",
  ],
  기타금융: [
    "우체국",
    "새마을금고중앙회",
    "신협",
    "산림조합중앙회",
    "우리종합금융",
    "저축은행중앙회",
  ],
};

const LIMIT_ROWS = [
  // 손해보험·공제
  { sector: "DAMAGE", name: "AIG손해보험", limit: "1,000만원 이하" },
  { sector: "DAMAGE", name: "NH농협손해보험", limit: "1,000만원 이하" },
  { sector: "DAMAGE", name: "라이나손해보험", limit: "1,000만원 이하" },
  { sector: "DAMAGE", name: "현대해상화재", limit: "1,000만원 이하" },
  { sector: "DAMAGE", name: "메리츠화재", limit: "500만원 이하" },
  { sector: "DAMAGE", name: "신협공제", limit: "500만원 이하" },
  { sector: "DAMAGE", name: "한화손해보험", limit: "300만원 이하" },
  { sector: "DAMAGE", name: "하나손해보험", limit: "300만원 이하" },
  { sector: "DAMAGE", name: "교직원공제", limit: "300만원 이하" },
  { sector: "DAMAGE", name: "새마을금고공제", limit: "300만원 이하" },
  { sector: "DAMAGE", name: "예별손해보험(MG손해보험)", limit: "300만원 미만" },
  { sector: "DAMAGE", name: "롯데손해보험", limit: "300만원 미만" },
  { sector: "DAMAGE", name: "DB손해보험", limit: "200만원 이하" },
  { sector: "DAMAGE", name: "삼성화재", limit: "200만원 이하" },
  { sector: "DAMAGE", name: "신한EZ손해보험", limit: "150만원 미만" },
  { sector: "DAMAGE", name: "우체국보험", limit: "100만원 이하" },
  { sector: "DAMAGE", name: "KB손해보험", limit: "100만원 미만" },
  { sector: "DAMAGE", name: "AXA손해보험", limit: "보험사 문의" },
  { sector: "DAMAGE", name: "흥국화재", limit: "보험사 문의" },
  // 생명보험
  { sector: "LIFE", name: "KDB생명", limit: "1,000만원 이하" },
  { sector: "LIFE", name: "교보생명", limit: "1,000만원 이하" },
  { sector: "LIFE", name: "삼성생명", limit: "1,000만원 이하" },
  { sector: "LIFE", name: "신한라이프(오렌지라이프)", limit: "1,000만원 이하" },
  { sector: "LIFE", name: "AIA생명", limit: "500만원 이하" },
  { sector: "LIFE", name: "미래에셋생명", limit: "500만원 이하" },
  { sector: "LIFE", name: "하나생명", limit: "500만원 이하" },
  { sector: "LIFE", name: "흥국생명", limit: "500만원 이하" },
  { sector: "LIFE", name: "IM라이프", limit: "300만원 이하" },
  { sector: "LIFE", name: "처브라이프", limit: "300만원 이하" },
  { sector: "LIFE", name: "DB생명", limit: "200만원 이하" },
  { sector: "LIFE", name: "NH농협생명", limit: "200만원 이하" },
  { sector: "LIFE", name: "ABL생명", limit: "100만원 이하" },
  { sector: "LIFE", name: "KB라이프(푸르덴셜생명)", limit: "100만원 이하" },
  { sector: "LIFE", name: "메트라이프생명", limit: "100만원 이하" },
  { sector: "LIFE", name: "한화생명", limit: "100만원 이하" },
  { sector: "LIFE", name: "교보라이프플래닛생명", limit: "100만원 이하" },
  { sector: "LIFE", name: "카디프(BNP)생명", limit: "100만원 이하" },
  { sector: "LIFE", name: "동양생명", limit: "팩스 미지원" },
  { sector: "LIFE", name: "라이나생명", limit: "보험사 문의" },
];

const DOCUMENT_GROUPS = [
  {
    key: "silson",
    title: "실비보험 (실손의료비)",
    items: [
      "공통: 입·통원 진료비 영수증, 약제비 영수증 (카드 전표 및 연말정산용 진료비납입확인서는 인정 불가)",
      "통원: 처방전(질병분류코드 기재 필수, 미기재 시 진단서·소견서 등 추가 증빙), 비급여 발생 시 진료비세부(산정)내역서",
      "입원: 진단서, 진료비세부(산정)내역서, 입퇴원확인서",
    ],
  },
  {
    key: "diagnosis",
    title: "진단금 (암·뇌질환·심질환)",
    items: [
      "공통: 진단명 및 질병분류코드가 포함된 진단서",
      "암: 조직검사결과지 (백혈병은 골수·혈액검사지, 뇌·폐·췌장암 조직검사 불가 시 방사선 판독지, 간암은 판독지·혈액검사지)",
      "뇌질환: CT, MRI, MRA 등 방사선 판독결과지",
      "심질환: 심전도검사, 심근효소검사, 관상동맥조영술, 심초음파 등 검사결과지",
    ],
  },
  {
    key: "fracture_surgery_dental",
    title: "골절 · 수술 · 치아보험",
    items: [
      "골절: 진단명(질병분류코드)과 진단일자가 기재된 의사소견서·통원확인서·진단서 중 택1",
      "수술: 진단명(질병분류코드), 수술명, 수술일자가 기재된 수술확인서 또는 진단서",
      "치아보험: 치과치료확인서 등 치료대상 치아별 치료내용이 확인되는 서류",
    ],
  },
  {
    key: "fetal",
    title: "태아보험 (신생아 입원 · 저체중아 · 유산/사산)",
    items: [
      "신생아 입원·저체중아: 입퇴원확인서·진료확인서·진단서 중 택1 (인큐베이터 기간 명시, 저체중아 입원일당은 출생증명서 추가)",
      "유산/사산: 유산은 진단서, 사산은 사산증명원",
    ],
  },
  {
    key: "disability",
    title: "장해 보험금",
    items: [
      "후유장해진단서 (또는 만성신부전·사지절단 등 대체 가능한 경우 일반진단서 및 X-ray 등 증빙)",
    ],
  },
  {
    key: "death",
    title: "사망 보험금",
    items: [
      "사망진단서(사체검안서) 원본 또는 원본대조필 사본, 피보험자 기본증명서(사망사실 기재)",
      "수익자 미지정 시 가족관계/혼인관계증명서, 다수 상속인 시 위임장·인감증명서(또는 본인서명사실확인서) 추가",
    ],
  },
];

function DialogHeader({ title, subtitle, onClose }) {
  return (
    <DialogTitle
      sx={{
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        gap: 2,
      }}
    >
      <Box sx={{ minWidth: 0 }}>
        <Typography sx={{ fontSize: 17, fontWeight: 900, color: "#ffffff" }}>
          {title}
        </Typography>
        {subtitle && (
          <Typography
            sx={{ fontSize: 12, fontWeight: 600, color: "#cbd5e1", mt: 0.4 }}
          >
            {subtitle}
          </Typography>
        )}
      </Box>
      <IconButton
        aria-label="모달 닫기"
        onClick={onClose}
        size="small"
        sx={{
          color: "#cbd5e1",
          bgcolor: "rgba(255,255,255,0.08)",
          "&:hover": { bgcolor: "rgba(255,255,255,0.16)", color: "#ffffff" },
        }}
      >
        <CloseIcon fontSize="small" />
      </IconButton>
    </DialogTitle>
  );
}

export function ClaimLimitDialog({ open, onClose }) {
  const [tab, setTab] = useState("ALL");
  const [query, setQuery] = useState("");
  const filtered = LIMIT_ROWS.filter(
    (row) =>
      (tab === "ALL" || row.sector === tab) &&
      row.name.toLowerCase().includes(query.trim().toLowerCase()),
  );
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      slotProps={{ paper: { className: "claim-design claim-dialog" } }}
    >
      <DialogHeader
        title="보험사별 팩스 청구 한도 안내"
        subtitle="손해보험·공제 및 생명보험 팩스 접수 기본 한도 기준"
        onClose={onClose}
      />
      <DialogContent dividers>
        <Stack spacing={2}>
          <Alert severity="info">
            아래 한도 금액은 보험사 기본 기준이며, 담당 심사자의 재량이나
            상품·담보에 따라 실제 적용 기준은 달라질 수 있습니다. 한도를
            초과하는 고액 청구는 원본 우편·모바일 앱·창구 접수를 확인해 주세요.
          </Alert>
          <Box
            sx={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {[
                ["ALL", "전체"],
                ["DAMAGE", "손해보험·공제"],
                ["LIFE", "생명보험"],
              ].map(([value, label]) => {
                const active = tab === value;
                return (
                  <Button
                    key={value}
                    type="button"
                    size="small"
                    variant={active ? "contained" : "outlined"}
                    onClick={() => setTab(value)}
                    sx={{
                      "&&": {
                        px: 2,
                        bgcolor: active ? "#121314" : "#ffffff",
                        color: active ? "#ffffff" : "#4e5968",
                        borderColor: active ? "#121314" : "#d1d6db",
                      },
                      "&&:hover": {
                        bgcolor: active ? "#1f2937" : "#f8fafc",
                        borderColor: "#121314",
                      },
                    }}
                  >
                    {label}
                  </Button>
                );
              })}
            </Stack>
            <TextField
              size="small"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="보험사명 검색"
              sx={{ width: { xs: "100%", sm: 220 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: "#8b95a1" }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>
          <Box
            sx={{
              display: "grid",
              gap: 1.25,
              gridTemplateColumns: {
                xs: "minmax(0, 1fr)",
                sm: "repeat(2, minmax(0, 1fr))",
              },
            }}
          >
            {filtered.map((row) => {
              const badgeStyle =
                row.limit === "팩스 미지원"
                  ? { bgcolor: "#fef2f2", color: "#dc2626", borderColor: "#fecaca" }
                  : row.limit === "보험사 문의"
                    ? { bgcolor: "#fffbeb", color: "#b45309", borderColor: "#fde68a" }
                    : { bgcolor: "#ecfdf5", color: "#059669", borderColor: "#a7f3d0" };
              return (
                <Box
                  key={row.name}
                  sx={{
                    px: 1.75,
                    py: 1.25,
                    borderRadius: "12px",
                    border: "1px solid #e6eaee",
                    bgcolor: "#f8fafc",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 1.5,
                  }}
                >
                  <Typography
                    sx={{ fontSize: 12.5, fontWeight: 800, color: "#121314" }}
                  >
                    {row.name}
                  </Typography>
                  <Chip
                    size="small"
                    label={row.limit}
                    variant="outlined"
                    sx={{ fontWeight: 800, fontSize: 11, ...badgeStyle }}
                  />
                </Box>
              );
            })}
          </Box>
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function ClaimDocumentsDialog({ open, onClose }) {
  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="md"
      slotProps={{ paper: { className: "claim-design claim-dialog" } }}
    >
      <DialogHeader
        title="청구 유형별 구비서류 체크리스트"
        subtitle="실비·진단금·골절·수술·치아·태아·장해·사망 필수 증빙 안내"
        onClose={onClose}
      />
      <DialogContent dividers>
        <Stack spacing={2}>
          <Alert severity="warning">
            신용카드 매출전표 및 연말정산 소득공제용 ‘진료비납입확인서’는 병원
            영수증으로 인정되지 않으므로 반드시 병원 발행 진료비 계산서·영수증을
            첨부해 주세요.
          </Alert>
          {DOCUMENT_GROUPS.map((group) => (
            <Box
              key={group.key}
              sx={{
                p: 2,
                borderRadius: "14px",
                border: "1px solid #e6eaee",
                bgcolor: "#f8fafc",
              }}
            >
              <Typography
                sx={{ fontSize: 13, fontWeight: 900, color: "#121314", mb: 1 }}
              >
                {group.title}
              </Typography>
              <Box
                component="ul"
                sx={{
                  m: 0,
                  pl: 2.5,
                  listStyleType: "disc",
                  color: "#4e5968",
                  fontSize: 12,
                  lineHeight: 1.7,
                  fontWeight: 600,
                }}
              >
                {group.items.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </Box>
            </Box>
          ))}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="contained">
          확인
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function GeneralStep3DocumentHint({
  accidentType,
  treatmentType,
  onOpenDocuments,
}) {
  let summaryTitle = "실비(통원·입원) 기본 구비서류";
  let bullets = [
    "진료비 영수증 · 약제비 영수증 (카드 전표·연말정산 납입확인서 제외)",
    "처방전 또는 질병분류코드가 기재된 진료확인서/소견서",
    "비급여 치료 시 진료비 세부(산정)내역서 필수",
  ];
  if (treatmentType === "입원/수술") {
    summaryTitle = "입원 · 수술 청구 구비서류";
    bullets = [
      "진단서 또는 입퇴원확인서 / 수술확인서 (질병분류코드·수술명 포함)",
      "진료비 영수증 및 진료비 세부(산정)내역서",
    ];
  } else if (treatmentType === "치아보험") {
    summaryTitle = "치아보험 청구 구비서류";
    bullets = [
      "치과치료확인서 (치료 치아 번호 및 보철·보존 치료 내용 필수)",
      "진료비 영수증 · 세부내역서 및 필요 시 파노라마/엑스레이 자료",
    ];
  } else if (accidentType === "교통사고") {
    summaryTitle = "교통사고 상해 구비서류";
    bullets = [
      "진단서/소견서, 진료비 영수증 및 세부내역서",
      "자동차보험 처리 시 지급결의서(보상처리확인서) 등 확인 서류",
    ];
  }
  return (
    <Box
      sx={{
        p: 2,
        borderRadius: "16px",
        bgcolor: "#f8fafc",
        border: "1px solid #e6eaee",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
          mb: 1,
        }}
      >
        <Typography sx={{ fontSize: 12.5, fontWeight: 900, color: "#121314" }}>
          {summaryTitle}
        </Typography>
        <Button
          type="button"
          size="small"
          variant="text"
          onClick={onOpenDocuments}
          sx={{
            minHeight: 26,
            px: 1,
            fontSize: 11.5,
            fontWeight: 900,
            color: "#03c75a",
          }}
        >
          전체 구비서류 보기
        </Button>
      </Box>
      <Box
        component="ul"
        sx={{
          m: 0,
          pl: 2.25,
          listStyleType: "disc",
          fontSize: 11.5,
          fontWeight: 600,
          color: "#4e5968",
          lineHeight: 1.65,
        }}
      >
        {bullets.map((item) => (
          <li key={item}>{item}</li>
        ))}
      </Box>
      <Typography
        sx={{ fontSize: 11, color: "#8b95a1", fontWeight: 600, mt: 1 }}
      >
        촬영 팁: 서류 네 모서리가 잘리지 않도록 그림자 없이 화면 가득 초점을
        맞춰 촬영해 주세요.
      </Typography>
    </Box>
  );
}

export function QuickBankButtons({
  selectedBank,
  onSelect,
  onOpenAll,
  disabled,
}) {
  return (
    <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.75 }}>
      {QUICK_BANKS.map((bank) => {
        const active = selectedBank === bank;
        return (
          <Button
            key={bank}
            type="button"
            size="small"
            variant="outlined"
            aria-busy={Boolean(disabled)} disabled={disabled}
            onClick={() => onSelect(bank)}
            sx={{
              "&&": {
                minHeight: 28,
                px: 1.25,
                py: 0.25,
                borderRadius: "8px",
                fontSize: 11,
                fontWeight: 800,
                bgcolor: active ? "#ecfdf5" : "#ffffff",
                color: active ? "#03c75a" : "#4e5968",
                borderColor: active ? "#03c75a" : "#d1d6db",
              },
              "&&:hover": {
                bgcolor: "#ecfdf5",
                borderColor: "#03c75a",
                color: "#03c75a",
              },
            }}
          >
            {bank}
          </Button>
        );
      })}
      {onOpenAll && (
        <Button
          type="button"
          size="small"
          variant="outlined"
          aria-busy={Boolean(disabled)} disabled={disabled}
          onClick={onOpenAll}
          sx={{
            "&&": {
              minHeight: 28,
              px: 1.25,
              py: 0.25,
              borderRadius: "8px",
              fontSize: 11,
              fontWeight: 900,
              bgcolor: "#f8fafc",
              color: "#03c75a",
              borderColor: "#86efac",
            },
            "&&:hover": {
              bgcolor: "#ecfdf5",
              borderColor: "#03c75a",
            },
          }}
        >
          + 전체 은행·증권사 선택
        </Button>
      )}
    </Box>
  );
}

export function BankPickerDialog({ open, onClose, onSelect, selectedBank }) {
  const [category, setCategory] = useState("은행");
  const [query, setQuery] = useState("");
  const categories = Object.keys(ALL_FINANCIAL_INSTITUTIONS);
  const searchNeedle = query.trim().toLowerCase();
  const list = searchNeedle
    ? categories.flatMap((cat) =>
        ALL_FINANCIAL_INSTITUTIONS[cat]
          .filter((name) => name.toLowerCase().includes(searchNeedle))
          .map((name) => ({ name, category: cat })),
      )
    : ALL_FINANCIAL_INSTITUTIONS[category].map((name) => ({
        name,
        category,
      }));

  return (
    <Dialog
      open={open}
      onClose={onClose}
      fullWidth
      maxWidth="sm"
      slotProps={{ paper: { className: "claim-design claim-dialog" } }}
    >
      <DialogHeader
        title="금융기관 선택 (은행·증권·기타)"
        subtitle="수령 계좌 금융기관을 선택하거나 상단에서 검색하세요"
        onClose={onClose}
      />
      <DialogContent dividers>
        <Stack spacing={2}>
          <Box
            sx={{
              display: "flex",
              flexDirection: { xs: "column", sm: "row" },
              alignItems: { xs: "stretch", sm: "center" },
              justifyContent: "space-between",
              gap: 1.5,
            }}
          >
            <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
              {categories.map((cat) => {
                const active = !searchNeedle && category === cat;
                return (
                  <Button
                    key={cat}
                    type="button"
                    size="small"
                    variant={active ? "contained" : "outlined"}
                    onClick={() => {
                      setQuery("");
                      setCategory(cat);
                    }}
                    sx={{
                      "&&": {
                        px: 1.75,
                        bgcolor: active ? "#121314" : "#ffffff",
                        color: active ? "#ffffff" : "#4e5968",
                        borderColor: active ? "#121314" : "#d1d6db",
                      },
                      "&&:hover": {
                        bgcolor: active ? "#1f2937" : "#f8fafc",
                        borderColor: "#121314",
                      },
                    }}
                  >
                    {cat} ({ALL_FINANCIAL_INSTITUTIONS[cat].length})
                  </Button>
                );
              })}
            </Stack>
            <TextField
              size="small"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="전체 금융기관 검색 (예: 토스, 삼성)"
              sx={{ width: { xs: "100%", sm: 220 } }}
              slotProps={{
                input: {
                  startAdornment: (
                    <InputAdornment position="start">
                      <SearchIcon fontSize="small" sx={{ color: "#8b95a1" }} />
                    </InputAdornment>
                  ),
                },
              }}
            />
          </Box>

          <Box
            sx={{
              display: "grid",
              gap: 1,
              maxHeight: 340,
              overflowY: "auto",
              pr: 0.5,
              gridTemplateColumns: {
                xs: "repeat(2, minmax(0, 1fr))",
                sm: "repeat(3, minmax(0, 1fr))",
              },
            }}
          >
            {list.map((item) => {
              const active = selectedBank === item.name;
              return (
                <Button
                  key={`${item.category}-${item.name}`}
                  type="button"
                  variant="outlined"
                  onClick={() => {
                    onSelect(item.name);
                    onClose();
                  }}
                  sx={{
                    "&&": {
                      justifyContent: "flex-start",
                      textAlign: "left",
                      minHeight: 42,
                      px: 1.5,
                      py: 1,
                      borderRadius: "12px",
                      bgcolor: active ? "#ecfdf5" : "#ffffff",
                      color: active ? "#03c75a" : "#121314",
                      borderColor: active ? "#03c75a" : "#e2e8f0",
                      borderWidth: active ? "2px" : "1px",
                      fontWeight: 800,
                      fontSize: 12,
                    },
                    "&&:hover": {
                      bgcolor: "#ecfdf5",
                      borderColor: "#03c75a",
                      color: "#03c75a",
                    },
                  }}
                >
                  <Box
                    sx={{
                      minWidth: 0,
                      width: "100%",
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {item.name}
                  </Box>
                </Button>
              );
            })}
          </Box>

          {!list.length && (
            <Alert severity="info">
              검색 결과가 없습니다. 입력창에 금융기관명을 직접 입력할 수도
              있습니다.
            </Alert>
          )}
        </Stack>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} variant="outlined">
          닫기
        </Button>
      </DialogActions>
    </Dialog>
  );
}

export function FaxMemoCard({ payload, update, busy, isPet = false }) {
  function applyTemplate(kind) {
    const subject = isPet
      ? `${payload.pet_name || "반려동물"}(보호자 ${payload.insured_name || "고객"}) 펫보험 청구`
      : `${payload.insured_name || "피보험자"}님 보험금 청구`;
    let text = "";
    if (kind === "planner") {
      const plannerName = payload.planner_name || "담당 설계사";
      const contact =
        payload.planner_phone || payload.insured_phone || "등록 연락처";
      text = `담당자(${plannerName})입니다. ${subject} 건 추가·보완 서류가 필요하면 ${contact}로 회신 부탁드립니다.`;
    } else {
      text = `첨부서류가 많아 나누어 발송합니다. ${subject} 서류로 합산 접수 검토 부탁드립니다.`;
    }
    update("fax_memo", text.slice(0, 150));
  }

  return (
    <Box
      sx={{
        p: 2,
        borderRadius: "16px",
        bgcolor: "#ffffff",
        border: "1px solid #e6eaee",
      }}
    >
      <Box
        sx={{
          display: "flex",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 1,
          flexWrap: "wrap",
          mb: 1,
        }}
      >
        <label
          htmlFor="claim-fax-memo"
          style={{ fontSize: 12, fontWeight: 900, color: "#121314" }}
        >
          팩스용 메모 첨부 (선택 · 별지 페이지 생성)
        </label>
        <Typography sx={{ fontSize: 11, fontWeight: 700, color: "#8b95a1" }}>
          {(payload.fax_memo || "").length} / 150자
        </Typography>
      </Box>
      <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap sx={{ mb: 1.25 }}>
        <Button
          type="button"
          size="small"
          variant="outlined"
          aria-busy={busy} disabled={busy}
          onClick={() => applyTemplate("planner")}
          sx={{ minHeight: 28, fontSize: 11, fontWeight: 800, bgcolor: "#f8fafc" }}
        >
          + 담당 설계사 안내 메모
        </Button>
        <Button
          type="button"
          size="small"
          variant="outlined"
          aria-busy={busy} disabled={busy}
          onClick={() => applyTemplate("split")}
          sx={{ minHeight: 28, fontSize: 11, fontWeight: 800, bgcolor: "#f8fafc" }}
        >
          + 분할 발송 안내 메모
        </Button>
      </Stack>
      <textarea
        id="claim-fax-memo"
        rows={2}
        maxLength={150}
        disabled={busy}
        value={payload.fax_memo || ""}
        onChange={(e) => update("fax_memo", e.target.value)}
        placeholder="보험사 보상팀 담당자에게 전달할 메모를 입력하면 PDF에 메모 페이지가 함께 생성됩니다."
        className="claim-input w-full px-3 py-2 rounded-xl border border-[#d1d6db] bg-white text-xs font-bold outline-none focus:border-primary"
      />
    </Box>
  );
}
