export const REVENUE_PRESETS = [
  { key: "SIMPLE_EASY", label: "신규 · 2,400만 미만", amount: 0, rangeLabel: "직전연도 2,400만 원 미만" },
  { key: "SIMPLE_STANDARD", label: "2,400만 ~ 7,500만", amount: 50_000_000, rangeLabel: "직전연도 2,400만 ~ 7,500만 원 미만" },
  { key: "DOUBLE_SELF", label: "7,500만 ~ 1.5억", amount: 100_000_000, rangeLabel: "직전연도 7,500만 ~ 1억 5,000만 원 미만" },
  { key: "DOUBLE_EXTERNAL", label: "1.5억 이상", amount: 180_000_000, rangeLabel: "직전연도 1억 5,000만 원 이상" },
];

export function formatKoreanWonSummary(value) {
  const num = Math.max(0, Math.floor(Number(value || 0)));
  if (!Number.isFinite(num) || num === 0) return "0원 (신규/미입력)";
  if (num < 10_000) return `${num.toLocaleString("ko-KR")}원`;

  const eok = Math.floor(num / 100_000_000);
  const remainderAfterEok = num % 100_000_000;
  const man = Math.floor(remainderAfterEok / 10_000);
  const won = remainderAfterEok % 10_000;

  const parts = [];
  if (eok > 0) parts.push(`${eok.toLocaleString("ko-KR")}억`);
  if (man > 0) parts.push(`${man.toLocaleString("ko-KR")}만`);
  if (won > 0 && eok === 0) parts.push(won.toLocaleString("ko-KR"));
  return `${parts.join(" ")} 원`;
}

export function resolveRevenueTier(prevYearRevenue, currentYearIncome = 0) {
  const prev = Math.max(0, Math.floor(Number(prevYearRevenue || 0)));
  const curr = Math.max(0, Math.floor(Number(currentYearIncome || 0)));
  const sincereFilingNotice = prev >= 500_000_000 || curr >= 500_000_000;

  if (prev >= 150_000_000) {
    return {
      tier: "DOUBLE_EXTERNAL",
      label: "복식부기 · 외부조정 필수",
      rangeLabel: "직전연도 수입금액 1억 5,000만 원 이상",
      severity: "warning",
      badgeColor: "warning",
      summary:
        "세무사가 작성한 외부조정계산서 첨부가 필수인 구간입니다(미첨부 시 무신고가산세 20% 적용 가능). 연중 거래내역·증빙을 정리한 뒤 5월에 담당 세무사에게 통합 엑셀을 전달하세요.",
      sincereFilingNotice,
      simpleRateExcludedByCurrentYear: false,
      steps: [
        {
          step: 1,
          title: "사업용 계좌 · 카드 내역 정리",
          detail: "홈택스 사업용 계좌 등록 여부를 확인하고, 월별 카드·계좌 엑셀과 경조사 증빙을 업로드하세요.",
          actionLabel: "파일 업로드 (탭1)",
          tabIndex: 0,
        },
        {
          step: 2,
          title: "AI 분류 & 월말 미검토 확정",
          detail: "업무용 경비와 가사·개인 지출을 분리해 장부의 신뢰도를 높여 두세요.",
          actionLabel: "장부 분리 (탭2)",
          tabIndex: 1,
        },
        {
          step: 3,
          title: "원천징수 · 다중 사업장 합산",
          detail: "전 보험사 3.3% 원천징수영수증과 타 사업장·부업 수입금액이 누락되지 않았는지 대조하세요.",
          actionLabel: "사업체 합산 (탭4)",
          tabIndex: 3,
        },
        {
          step: 4,
          title: "통합 엑셀 → 담당 세무사 전달",
          detail: "더존·세무사랑 전표 시트가 포함된 통합 엑셀을 내려받아 5월 외부조정 의뢰 시 전달하세요.",
          actionLabel: "통합 엑셀·전달 (탭5)",
          tabIndex: 4,
        },
      ],
    };
  }

  if (prev >= 75_000_000) {
    return {
      tier: "DOUBLE_SELF",
      label: "복식부기 · 자기조정 대상",
      rangeLabel: "직전연도 수입금액 7,500만 ~ 1억 5,000만 원 미만",
      severity: "info",
      badgeColor: "info",
      summary:
        "홈택스 사업용 계좌 등록 및 복식부기 기장이 의무인 구간입니다(미기장 시 무기장가산세 20%). 참고용 표준손익계산서·표준재무상태표를 검토해 5월 자기조정 신고를 준비하세요.",
      sincereFilingNotice,
      simpleRateExcludedByCurrentYear: false,
      steps: [
        {
          step: 1,
          title: "사업용 계좌 등록 & 매월 업로드",
          detail: "영업 전용 계좌를 홈택스에 등록하고, 카드·은행 엑셀과 경조사 증빙을 꾸준히 올리세요.",
          actionLabel: "파일 업로드 (탭1)",
          tabIndex: 0,
        },
        {
          step: 2,
          title: "AI 분류 & 복식부기 계정 확정",
          detail: "AI가 제안한 계정과목을 점검하고 가사 지출을 제외해 표준재무제표 정확도를 높이세요.",
          actionLabel: "장부 분리 (탭2)",
          tabIndex: 1,
        },
        {
          step: 3,
          title: "3.3% 원천징수영수증 대조",
          detail: "모든 보험사·GA의 3.3% 원천징수영수증 PDF를 올려 기납부세액을 합산 검증하세요.",
          actionLabel: "원천징수 대조 (탭3)",
          tabIndex: 2,
        },
        {
          step: 4,
          title: "표준재무제표 검토 · 자기조정 준비",
          detail: "표준손익계산서·재무상태표와 4단계 가이드를 확인해 5월 신고를 준비하고 PC에 5년 백업하세요.",
          actionLabel: "재무제표·신고 (탭5)",
          tabIndex: 4,
        },
      ],
    };
  }

  const simpleRateExcludedByCurrentYear = prev < 24_000_000 && curr >= 75_000_000;
  if (prev >= 24_000_000 || simpleRateExcludedByCurrentYear) {
    return {
      tier: "SIMPLE_STANDARD",
      label: "간편장부 · 기준경비율 구간",
      rangeLabel: simpleRateExcludedByCurrentYear
        ? "직전연도 2,400만 미만 · 당해연도 7,500만 원 이상(단순경비율 배제)"
        : "직전연도 수입금액 2,400만 ~ 7,500만 원 미만",
      severity: "info",
      badgeColor: "primary",
      summary: simpleRateExcludedByCurrentYear
        ? "당해연도 수입금액이 7,500만 원 이상이므로 단순경비율 적용이 배제됩니다. 실제 영업 경비를 빠짐없이 기장하고, 요건 충족 시 자발적 복식부기 기장세액공제(20%)도 검토하세요."
        : "단순경비율 적용이 어려운 구간이므로 실제 카드·계좌 영업 경비 기장이 세금 환급·절감에 직결됩니다. 요건 충족 시 자발적 복식부기 기장세액공제(산출세액 20%, 최대 100만 원)도 검토해 보세요.",
      sincereFilingNotice,
      simpleRateExcludedByCurrentYear,
      steps: [
        {
          step: 1,
          title: "카드·계좌 엑셀 & 경조사 올리기",
          detail: "단순경비율 대신 실제 경비 증빙이 중요합니다. 카드·은행 내역과 청첩장·부고장을 올리세요.",
          actionLabel: "파일 업로드 (탭1)",
          tabIndex: 0,
        },
        {
          step: 2,
          title: "AI 분류 & 실제 영업 경비 확정",
          detail: "업무 관련 경비를 확정하고 개인 생활비 지출은 제외해 간편장부 필요경비를 산출하세요.",
          actionLabel: "장부 분리 (탭2)",
          tabIndex: 1,
        },
        {
          step: 3,
          title: "전 보험사 원천징수 · N잡 합산",
          detail: "3.3% 원천징수영수증 PDF를 모두 등록해 5월 합산 신고 누락과 가산세를 예방하세요.",
          actionLabel: "원천징수 대조 (탭3)",
          tabIndex: 2,
        },
        {
          step: 4,
          title: "간편장부 요약 & 기장공제 검토",
          detail: "간편장부 요약으로 홈택스 직접 신고를 준비하고, 자발적 복식부기 20% 공제 유불리 비교 후 백업하세요.",
          actionLabel: "신고·백업 (탭5)",
          tabIndex: 4,
        },
      ],
    };
  }

  return {
    tier: "SIMPLE_EASY",
    label: "간편장부 · 단순경비율 비교 가능",
    rangeLabel: "직전연도 수입금액 2,400만 원 미만 (또는 신규)",
    severity: "success",
    badgeColor: "success",
    summary:
      "단순경비율 추계(2월 사업소득 연말정산 포함)와 5월 실제 경비 간편장부 신고 중 유리한 쪽을 비교할 수 있는 구간입니다. (단, 당해연도 수입금액이 7,500만 원 이상이면 단순경비율 배제)",
    sincereFilingNotice,
    simpleRateExcludedByCurrentYear: false,
    steps: [
      {
        step: 1,
        title: "3.3% 원천징수영수증 PDF 대조",
        detail: "작년·올해 지급받은 수당과 기납부 3.3% 원천세를 먼저 확인해 환급 여력을 파악하세요.",
        actionLabel: "원천징수 대조 (탭3)",
        tabIndex: 2,
      },
      {
        step: 2,
        title: "카드·은행 엑셀 & 경조사 업로드",
        detail: "실제 영업 경비가 단순경비율보다 큰지 비교하려면 카드·계좌 내역과 경조사 증빙을 올리세요.",
        actionLabel: "파일 업로드 (탭1)",
        tabIndex: 0,
      },
      {
        step: 3,
        title: "AI 분류 & 가사·업무 분리",
        detail: "AI 분류 결과를 확인해 영업 경비만 남기고 개인 생활비 지출은 제외하세요.",
        actionLabel: "장부 분리 (탭2)",
        tabIndex: 1,
      },
      {
        step: 4,
        title: "단순경비율 vs 장부 비교 · 백업",
        detail: "5번 탭 시뮬레이터에서 단순경비율과 실제 장부 유불리를 비교한 뒤 신고 준비 및 5년 PC 백업을 진행하세요.",
        actionLabel: "비교·신고 (탭5)",
        tabIndex: 4,
      },
    ],
  };
}
