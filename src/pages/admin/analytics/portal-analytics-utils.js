export function formatPortalDuration(seconds) {
  const sec = Math.max(0, Math.round(Number(seconds) || 0));
  if (sec < 60) return `${sec}초`;
  const mins = Math.floor(sec / 60);
  const rem = sec % 60;
  if (mins < 60) return rem > 0 ? `${mins}분 ${rem}초` : `${mins}분`;
  const hrs = Math.floor(mins / 60);
  const remMin = mins % 60;
  return `${hrs}시간 ${remMin}분`;
}

export function buildPortalChartConfig(chartMode = "overview") {
  if (chartMode === "engagement") {
    return {
      series: [
        { key: "chat_messages", label: "1:1 채팅 메시지", color: "#0D9488", type: "bar" },
        { key: "customer_sessions", label: "고객 포털 세션", color: "#0284C7", type: "line" },
        { key: "proposal_views", label: "제안서 열람", color: "#7C3AED", type: "line" },
      ],
      formatter: (v, key) =>
        `${Number(v || 0).toLocaleString()}${key === "customer_sessions" ? "회" : "건"}`,
    };
  }
  if (chartMode === "actions") {
    return {
      series: [
        { key: "consents", label: "통합 전자동의", color: "#03C75A", type: "bar" },
        { key: "claims", label: "보험금 청구", color: "#2563EB", type: "line" },
        { key: "bookings", label: "상담 예약", color: "#F59E0B", type: "line" },
        { key: "pension_intakes", label: "연금 자료 제출", color: "#EC4899", type: "line" },
      ],
      formatter: (v) => `${Number(v || 0).toLocaleString()}건`,
    };
  }
  return {
    series: [
      { key: "total_interactions", label: "포털 상호작용", color: "#0D9488", type: "bar" },
      { key: "links_created", label: "신규 고객 링크", color: "#0284C7", type: "line" },
      { key: "active_agents", label: "활성 설계사", color: "#03C75A", type: "line" },
    ],
    formatter: (v, key) =>
      `${Number(v || 0).toLocaleString()}${key === "active_agents" ? "명" : key === "links_created" ? "개" : "건"}`,
  };
}

export function summarizePortalPending(pending) {
  const safe = pending || {};
  const claims = Math.max(0, Number(safe.pending_claims || 0));
  const coverage = Math.max(0, Number(safe.pending_coverage_reviews || 0));
  const chats = Math.max(0, Number(safe.unread_customer_chats || 0));
  const pension = Math.max(0, Number(safe.pending_pension_intakes || 0));
  const computedTotal = claims + coverage + chats + pension;
  const total =
    safe.pending_total !== undefined && safe.pending_total !== null
      ? Math.max(0, Number(safe.pending_total || 0))
      : computedTotal;
  return {
    claims,
    coverage,
    chats,
    pension,
    total,
  };
}

export function formatPortalDashboardSubtext(portalSum) {
  if (!portalSum || portalSum.available === false) {
    return "고객 포털 데이터를 준비 중입니다";
  }
  const periodLinks = Number(portalSum.period_links_created || 0).toLocaleString();
  const totalLinks = Number(portalSum.total_links || 0).toLocaleString();
  const interactions = Number(portalSum.period_total_interactions || 0).toLocaleString();
  return `링크 +${periodLinks}개 (누적 ${totalLinks}) · 상호작용 ${interactions}건`;
}
