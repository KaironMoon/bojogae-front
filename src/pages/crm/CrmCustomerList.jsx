/* eslint-disable react/prop-types */
import { useState } from "react";
import { Button, Checkbox, Menu, MenuItem } from "@mui/material";
import { Link } from "react-router-dom";
import Icon from "./ContractDesignIcon";
import { Directions } from "./CrmShared";
import { customerAddressDisplay } from "./customer-address-display";
import { METHODS, RESULTS, STAGES, canShowPlanHgaGiftRegisterRowAction, canShowPlanHgaGiftTalkRowAction, formatPhone, hasNavigableLocation, localDateTime } from "./crm-utils";
import { categoryTone, mergeCategoryOptions } from "./customer-category-utils";
import { customerSortState, nextCustomerSort, residentPrefix } from "./customer-group-options";
import { hasMedicalInfo } from "./CrmCustomerQuickActions";

function consultationTone(label, result) {
  const normalized = String(label || "").trim();
  if (
    normalized === "부재" ||
    normalized === "결번" ||
    normalized === "번호 오류" ||
    result === "ABSENT" ||
    result === "WRONG_NUMBER"
  ) {
    return "amber";
  }
  if (normalized === "재연락요청" || normalized === "재통화 요청" || result === "CALLBACK") {
    return "violet";
  }
  if (normalized === "방문약속" || normalized === "방문" || normalized === "청약진행") {
    return "blue";
  }
  if (normalized === "계약완료" || normalized === "연결" || result === "CONNECTED") {
    return "green";
  }
  if (normalized === "거절" || result === "REFUSED") {
    return "rose";
  }
  if (normalized === "상담종료") {
    return "slate";
  }
  return "neutral";
}

function consultationCategoryMeta(consultation) {
  if (!consultation) return null;
  const label =
    (consultation.status_label || "").trim() ||
    RESULTS[consultation.result] ||
    METHODS[consultation.method] ||
    "상담";
  return { label, tone: consultationTone(label, consultation.result) };
}

function shortConsultationDate(occurredAt) {
  if (!occurredAt) return "";
  const formatted = localDateTime(occurredAt);
  const currentYear = localDateTime().slice(0, 4);
  if (formatted.slice(0, 4) === currentYear) {
    return `${formatted.slice(5, 7)}.${formatted.slice(8, 10)} ${formatted.slice(11, 16)}`;
  }
  return `${formatted.slice(2, 4)}.${formatted.slice(5, 7)}.${formatted.slice(8, 10)}`;
}

function formatListDateTime(value) {
  if (!value) return "—";
  const formatted = localDateTime(value);
  const currentYear = localDateTime().slice(0, 4);
  if (formatted.slice(0, 4) === currentYear) {
    return `${formatted.slice(5, 7)}.${formatted.slice(8, 10)} ${formatted.slice(11, 16)}`;
  }
  return `${formatted.slice(2, 4)}.${formatted.slice(5, 7)}.${formatted.slice(8, 10)} ${formatted.slice(11, 16)}`;
}

function shortConsultationSummary(consultation, categoryLabel) {
  if (!consultation) return { text: "", full: "" };
  const normalized = String(consultation.content || "").replace(/\s+/g, " ").trim();
  if (!normalized || normalized === categoryLabel) return { text: "", full: "" };
  const text = normalized.length > 80 ? `${normalized.slice(0, 80)}…` : normalized;
  return { text, full: normalized };
}

const SORT_TITLES = {
  updated: {
    desc: "최근 수정일순 정렬 중 (클릭 시 과거 수정일순)",
    asc: "과거 수정일순 정렬 중 (클릭 시 최근 수정일순)",
    idle: "최근 수정일순으로 정렬",
  },
  created: {
    desc: "최근 등록일순 정렬 중 (클릭 시 과거 등록일순)",
    asc: "과거 등록일순 정렬 중 (클릭 시 최근 등록일순)",
    idle: "최근 등록일순으로 정렬",
  },
  name: {
    asc: "이름 가나다순 정렬 중 (클릭 시 이름 역순)",
    desc: "이름 역순 정렬 중 (클릭 시 이름 가나다순)",
    idle: "이름 가나다순으로 정렬",
  },
  rrn: {
    asc: "주민번호 오름차순 정렬 중 (클릭 시 내림차순)",
    desc: "주민번호 내림차순 정렬 중 (클릭 시 오름차순)",
    idle: "주민번호 오름차순으로 정렬",
  },
  category: {
    asc: "고객 구분 가나다순 정렬 중 (클릭 시 역순)",
    desc: "고객 구분 역순 정렬 중 (클릭 시 가나다순)",
    idle: "고객 구분 가나다순으로 정렬",
  },
};

function SortHeaderButton({ field, label, sort, onSort }) {
  const { active, direction, bidirectional } = customerSortState(sort, field);
  const nextSort = nextCustomerSort(sort, field);
  const icon = active ? (direction === "desc" ? "↓" : "↑") : (bidirectional ? "↕" : "↑");
  const title = SORT_TITLES[field]?.[direction || "idle"] || label;
  return (
    <button
      type="button"
      className="customer-sort-btn"
      data-active={active || undefined}
      aria-pressed={active}
      title={title}
      onClick={() => onSort?.(nextSort)}
    >
      {label}
      <span className="customer-sort-icon" aria-hidden="true">{icon}</span>
    </button>
  );
}

function CustomerListEntry({
  customer: c,
  cards,
  checked,
  selection,
  onDetails,
  onQuickAction,
  absenceSendingIds,
  onStageChange,
  stageUpdatingIds,
  categoryOptions = [],
  onCategoryChange,
  categoryUpdatingIds,
  canInsurerRegister,
  canUsePlanHga,
  canUseKone,
}) {
  const address = customerAddressDisplay(c);
  const prefix = residentPrefix(c.resident_number);
  const [copyStatus, setCopyStatus] = useState("");
  const [moreAnchorEl, setMoreAnchorEl] = useState(null);
  const detail = event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      onDetails();
    }
  };
  const checkbox = <Checkbox size="small" checked={checked} onChange={e => selection.change(c.id, e.target.checked, e.nativeEvent.shiftKey)} inputProps={{ "aria-label": `${c.name} 고객 선택` }} />;
  const name = <Link className="customer-list-name" to={`/crm/customers/${c.id}`} onClick={detail}>{c.name}</Link>;
  const notes = c.alias ? <small>{c.alias}</small> : null;
  const currentCategory = String(c.customer_category || "").trim();
  const mergedCategoryOptions = mergeCategoryOptions({ defaults: categoryOptions }, currentCategory);
  const categoryToneName = categoryTone(currentCategory);
  const categoryControl = !c.archived && onCategoryChange ? (
    <select
      className={`crm-customer-category-select crm-customer-category--${categoryToneName}`}
      aria-label={`${c.name} 고객 구분`}
      value={currentCategory}
      disabled={Boolean(categoryUpdatingIds?.[c.id])}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onCategoryChange(c, e.target.value)}
    >
      <option value="">미지정</option>
      {mergedCategoryOptions.map((option) => (
        <option key={option} value={option}>{option}</option>
      ))}
    </select>
  ) : (
    <span className={`crm-customer-category-pill crm-customer-category--${categoryToneName}`}>
      {currentCategory || "미지정"}
    </span>
  );
  const rrn = prefix ? <span className="customer-list-rrn">{prefix}</span> : null;
  const stage = !c.archived && onStageChange ? (
    <select
      className={`crm-customer-stage-select crm-customer-stage--${c.stage || "UNCONTACTED"}`}
      aria-label={`${c.name} 상담 단계`}
      value={c.stage || "UNCONTACTED"}
      disabled={Boolean(stageUpdatingIds?.[c.id])}
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => onStageChange(c, e.target.value)}
    >
      {Object.entries(STAGES).map(([key, label]) => (
        <option key={key} value={key}>{label}</option>
      ))}
    </select>
  ) : (
    <span className={`crm-customer-stage crm-customer-stage--${c.stage}`}>{STAGES[c.stage] || "미확인"}</span>
  );
  const contracts = <span className="customer-list-contracts">계약 {c.contract_count || 0}건</span>;
  const stopBadge = c.do_not_contact ? <span className="crm-customer-stop">연락 중단</span> : null;
  const consultMeta = consultationCategoryMeta(c.last_consultation);
  const consultSummary = shortConsultationSummary(c.last_consultation, consultMeta?.label);
  const consultTime = shortConsultationDate(c.last_consultation?.occurred_at);
  const latestConsultation = c.last_consultation ? (
    <div className="customer-list-consult">
      <div className="customer-list-consult-head">
        {consultMeta && (
          <span className={`customer-list-consult-cat customer-list-consult-cat--${consultMeta.tone}`}>
            {consultMeta.label}
          </span>
        )}
        {consultTime && <time className="customer-list-consult-time">{consultTime}</time>}
      </div>
      {consultSummary.text && (
        <p className="customer-list-consult-text" title={consultSummary.full}>
          {consultSummary.text}
        </p>
      )}
    </div>
  ) : (
    <span className="customer-list-consult-empty">최근 상담 이력 없음</span>
  );
  const contact = <>
    {c.phone ? <button className="customer-list-copy" type="button" title="전화번호 복사" onClick={async () => {
      try {
        await navigator.clipboard.writeText(formatPhone(c.phone));
        setCopyStatus("전화번호를 복사했습니다.");
      } catch { setCopyStatus("전화번호를 복사하지 못했습니다."); }
    }}>{formatPhone(c.phone)}</button> : <span>연락처 미등록</span>}
    {copyStatus && <small role="status">{copyStatus}</small>}
    {c.location?.address && <small title={c.location.address}>{c.location.address}</small>}
    {address.state !== "confirmed" && <button type="button" className="crm-customer-address-status" data-state={address.state} onClick={onDetails}>{address.label}</button>}
  </>;
  const dates = <div className="customer-list-dates">{[["수정", c.updated_at], ["등록", c.created_at]].map(([label, value]) => <span key={label}>{label} <time dateTime={value || undefined} title={value ? localDateTime(value).replace("T", " ") : undefined}>{formatListDateTime(value)}</time></span>)}</div>;
  const visitTask = (c.next_visit && hasNavigableLocation(c.next_visit.location))
    ? c.next_visit
    : (c.next_task?.kind === "VISIT" && hasNavigableLocation(c.next_task.location) ? c.next_task : null);
  const primaryActions = (
    <>
      {!c.archived && onQuickAction && (
        <>
          <Button className="customer-quick-btn customer-quick-btn--appointment" onClick={() => onQuickAction("appointment", c)}><Icon name="calendar" />약속</Button>
          <Button className="customer-quick-btn customer-quick-btn--consultation" onClick={() => onQuickAction("consultation", c)}><Icon name="message_plus" />상담</Button>
          <Button className="customer-quick-btn customer-quick-btn--portal" title="고객 전용 포털 링크 발급 · 보조개톡 발송" onClick={() => onQuickAction("portal_link", c)}><Icon name="smartphone" />포털</Button>
        </>
      )}
      {c.phone && <Button component="a" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />전화</Button>}
      <Button component={Link} to={`/crm/customers/${c.id}`} onClick={detail}>상세</Button>
    </>
  );
  const secondaryCardItems = [];
  if (!c.archived && onQuickAction) {
    secondaryCardItems.push(
      <MenuItem
        key="absence_talk"
        disabled={Boolean(absenceSendingIds?.[c.id])}
        onClick={() => { setMoreAnchorEl(null); onQuickAction("absence_talk", c); }}
      >
        {absenceSendingIds?.[c.id] ? "전달 중…" : "부재카톡"}
      </MenuItem>
    );
    if (canUsePlanHga && canShowPlanHgaGiftTalkRowAction(c)) {
      secondaryCardItems.push(
        <MenuItem key="gift_talk" onClick={() => { setMoreAnchorEl(null); onQuickAction("gift_talk", c); }}>
          사은품톡
        </MenuItem>
      );
    }
    secondaryCardItems.push(
      <MenuItem key="medical" onClick={() => { setMoreAnchorEl(null); onQuickAction("medical", c); }}>
        {hasMedicalInfo(c) ? "병력 (등록됨)" : "병력"}
      </MenuItem>,
      <MenuItem key="design" onClick={() => { setMoreAnchorEl(null); onQuickAction("design", c); }}>
        설계 의뢰
      </MenuItem>
    );
  }
  if (!c.archived && canInsurerRegister) {
    secondaryCardItems.push(
      <MenuItem
        key="insurer_register"
        component={Link}
        to={`/insurer-registration/apply?customerId=${encodeURIComponent(c.id)}`}
        state={{ crmCustomer: c }}
        onClick={() => setMoreAnchorEl(null)}
      >
        고객등록
      </MenuItem>
    );
  }
  if (!c.archived) {
    secondaryCardItems.push(
      <MenuItem
        key="claim"
        component={Link}
        to={`/claims/new?customerId=${encodeURIComponent(c.id)}`}
        state={{ crmCustomer: c }}
        onClick={() => setMoreAnchorEl(null)}
      >
        보험금 청구
      </MenuItem>
    );
  }
  if (!c.archived && canUsePlanHga && canShowPlanHgaGiftRegisterRowAction(c) && onQuickAction) {
    secondaryCardItems.push(
      <MenuItem key="gift_register" onClick={() => { setMoreAnchorEl(null); onQuickAction("gift_register", c); }}>
        {c.planhga_gift_registered ? "사은품 등록됨" : "사은품 등록"}
      </MenuItem>
    );
  }
  if (!c.archived && canUseKone && onQuickAction) {
    secondaryCardItems.push(
      <MenuItem key="kone_register" onClick={() => { setMoreAnchorEl(null); onQuickAction("kone_register", c); }}>
        {c.kone_linked ? "K-one 등록됨" : "K-one 등록"}
      </MenuItem>
    );
  }
  const actions = cards ? (
    <div className="customer-list-actions">
      {primaryActions}
      {secondaryCardItems.length > 0 && (
        <>
          <Button
            className="customer-quick-btn"
            aria-haspopup="menu"
            aria-expanded={Boolean(moreAnchorEl)}
            onClick={(event) => setMoreAnchorEl(event.currentTarget)}
          >
            더보기
          </Button>
          <Menu
            anchorEl={moreAnchorEl}
            open={Boolean(moreAnchorEl)}
            onClose={() => setMoreAnchorEl(null)}
            anchorOrigin={{ vertical: "top", horizontal: "right" }}
            transformOrigin={{ vertical: "bottom", horizontal: "right" }}
            sx={{ zIndex: (theme) => theme.zIndex.modal + 10 }}
            slotProps={{ paper: { sx: { maxHeight: "60dvh" } } }}
          >
            {secondaryCardItems}
          </Menu>
        </>
      )}
      {visitTask && (
        <Directions
          className="customer-quick-btn customer-quick-btn--visit-directions"
          label={<><Icon name="navigation" />약속 길찾기</>}
          location={visitTask.location}
          title={`${visitTask.due_date || ""} 약속 장소: ${visitTask.location?.address || "지정 위치"}`}
        />
      )}
      <Directions location={c.location || {}} />
    </div>
  ) : <div className="customer-list-actions">
    {!c.archived && onQuickAction && <>
      <Button
        className="customer-quick-btn customer-quick-btn--absence-talk"
        data-disabled-reason="발송 중입니다. 발송이 끝난 후 다시 시도해 주세요." disabled={Boolean(absenceSendingIds?.[c.id])}
        title="등록된 부재 안내 문구와 명함·프로필 사진으로 보조개톡 발송 준비 (모바일은 카톡 공유)"
        onClick={() => onQuickAction("absence_talk", c)}
      >
        <Icon name="message" />{absenceSendingIds?.[c.id] ? "전달 중…" : "부재카톡"}
      </Button>
      {canUsePlanHga && canShowPlanHgaGiftTalkRowAction(c) && (
        <Button
          className="customer-quick-btn customer-quick-btn--gift-talk"
          title="현대홈쇼핑 방송 사은품 사진을 선택해 보조개톡으로 자동 입력"
          onClick={() => onQuickAction("gift_talk", c)}
        >
          <Icon name="image" />사은품톡
        </Button>
      )}
      <Button className="customer-quick-btn customer-quick-btn--appointment" onClick={() => onQuickAction("appointment", c)}><Icon name="calendar" />약속</Button>
      <Button className={`customer-quick-btn customer-quick-btn--medical${hasMedicalInfo(c) ? " has-data" : ""}`} title={c.medical_history || "병력·복약 이력 등록"} onClick={() => onQuickAction("medical", c)}><Icon name="document" />병력</Button>
      <Button className="customer-quick-btn customer-quick-btn--consultation" onClick={() => onQuickAction("consultation", c)}><Icon name="message_plus" />상담</Button>
      <Button className="customer-quick-btn customer-quick-btn--portal" title="고객 전용 포털 링크 발급 · 보조개톡 발송" onClick={() => onQuickAction("portal_link", c)}><Icon name="smartphone" />포털 링크</Button>
      <Button className="customer-quick-btn customer-quick-btn--design" onClick={() => onQuickAction("design", c)}><Icon name="sparkles" />설계 의뢰</Button>
    </>}
    {!c.archived && canInsurerRegister && (
      <Button
        className="customer-quick-btn customer-quick-btn--insurer-register"
        component={Link}
        to={`/insurer-registration/apply?customerId=${encodeURIComponent(c.id)}`}
        state={{ crmCustomer: c }}
        title="이 고객 정보로 보험사 고객등록 신청"
      >
        <Icon name="user_plus" />고객등록
      </Button>
    )}
    {!c.archived && (
      <Button
        className="customer-quick-btn customer-quick-btn--claim"
        component={Link}
        to={`/claims/new?customerId=${encodeURIComponent(c.id)}`}
        state={{ crmCustomer: c }}
        title="이 고객 정보로 보험금 청구 작성"
      >
        <Icon name="receipt" />청구
      </Button>
    )}
    {!c.archived && canUsePlanHga && canShowPlanHgaGiftRegisterRowAction(c) && onQuickAction && (
      <Button
        className={`customer-quick-btn customer-quick-btn--gift-register${c.planhga_gift_registered ? " is-registered" : ""}`}
        title={c.planhga_gift_registered ? `PlanH 사은품 등록됨${c.planhga_gift_nm ? ` (${c.planhga_gift_nm})` : ""} · 클릭 시 확인/수정` : "PlanH 고객리스트의 사은품 등록 진행"}
        onClick={() => onQuickAction("gift_register", c)}
      >
        <Icon name={c.planhga_gift_registered ? "check" : "gift"} />{c.planhga_gift_registered ? "사은품 등록됨" : "사은품 등록"}
      </Button>
    )}
    {!c.archived && canUseKone && onQuickAction && (
      <Button
        className={`customer-quick-btn customer-quick-btn--kone${c.kone_linked ? " is-linked" : ""}`}
        title={c.kone_linked ? "이미 K-one에 연동된 고객입니다 (클릭 시 확인)" : "이 고객 정보를 K-one에 등록"}
        onClick={() => onQuickAction("kone_register", c)}
      >
        <Icon name={c.kone_linked ? "check" : "user_plus"} />{c.kone_linked ? "K-one 등록됨" : "K-one 등록"}
      </Button>
    )}
    {c.phone && cards && <Button component="a" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />전화</Button>}
    <Button component={Link} to={`/crm/customers/${c.id}`} onClick={detail}>상세</Button>
    {visitTask && (
      <Directions
        className="customer-quick-btn customer-quick-btn--visit-directions"
        label={<><Icon name="navigation" />약속 길찾기</>}
        location={visitTask.location}
        title={`${visitTask.due_date || ""} 약속 장소: ${visitTask.location?.address || "지정 위치"}`}
      />
    )}
    <Directions location={c.location || {}} />
  </div>;
  const row = { ...selection.row(c.id), "data-selected": checked || undefined };
  if (cards) return <article className="customer-list-card" {...row}>
    <div className="customer-list-card-heading"><div>{checkbox}{name}{categoryControl}{rrn}</div><div>{stage}{contracts}{stopBadge}</div></div>
    <div className="customer-list-card-body">{contact}{notes}{latestConsultation}</div>
    <div className="customer-list-card-footer">{dates}{actions}</div>
  </article>;
  return <tr {...row}>
    <td>{checkbox}</td><td>{name}{notes}</td><td>{categoryControl}</td><td>{rrn ?? "—"}</td><td>{contact}</td>
    <td><div className="customer-list-stage-cell"><div className="customer-list-badges">{stage}{contracts}{stopBadge}</div></div></td><td>{latestConsultation}</td><td>{dates}</td><td>{actions}</td>
  </tr>;
}

export default function CrmCustomerList({ cards, customers, sort = "created_desc", onSort, ...entry }) {
  const rows = customers.map(customer => <CustomerListEntry key={customer.id} customer={customer} cards={cards}
    checked={entry.selectedIds.has(customer.id)} onDetails={() => entry.onDetails(customer)}
    onQuickAction={entry.onQuickAction} absenceSendingIds={entry.absenceSendingIds} onStageChange={entry.onStageChange}
    stageUpdatingIds={entry.stageUpdatingIds}
    categoryOptions={entry.categoryOptions} onCategoryChange={entry.onCategoryChange}
    categoryUpdatingIds={entry.categoryUpdatingIds} selection={entry.selection}
    canInsurerRegister={entry.canInsurerRegister}
    canUsePlanHga={entry.canUsePlanHga}
    canUseKone={entry.canUseKone} />);
  const dateHeaderAriaSort = sort === "updated_desc" || sort === "created_desc"
    ? "descending"
    : sort === "updated_asc" || sort === "created_asc"
      ? "ascending"
      : "none";
  if (cards) {
    return <>
      <div className="customer-card-sort-bar" role="group" aria-label="고객 정렬">
        <span className="customer-card-sort-label">정렬</span>
        <SortHeaderButton field="created" label="등록일" sort={sort} onSort={onSort} />
        <SortHeaderButton field="updated" label="수정일" sort={sort} onSort={onSort} />
        <SortHeaderButton field="name" label="고객명" sort={sort} onSort={onSort} />
        <SortHeaderButton field="category" label="구분" sort={sort} onSort={onSort} />
        <SortHeaderButton field="rrn" label="주민번호" sort={sort} onSort={onSort} />
      </div>
      <div className="customer-list-cards">{rows}</div>
    </>;
  }
  return <div className="customer-list-table-wrap" role="region" aria-label="고객 테이블" tabIndex={0}>
    <table className="customer-list-table">
      <colgroup>
        <col className="customer-col-select" />
        <col className="customer-col-name" />
        <col className="customer-col-category" />
        <col className="customer-col-rrn" />
        <col className="customer-col-contact" />
        <col className="customer-col-stage" />
        <col className="customer-col-consult" />
        <col className="customer-col-dates" />
        <col className="customer-col-actions" />
      </colgroup>
      <thead><tr>
      <th scope="col">선택</th>
      <th scope="col" aria-sort={sort === "name_asc" ? "ascending" : sort === "name_desc" ? "descending" : "none"}>
        <span className="customer-th-sort-group">
          <SortHeaderButton field="name" label="고객명" sort={sort} onSort={onSort} />
          <span className="customer-th-sub">· 별칭</span>
        </span>
      </th>
      <th scope="col" aria-sort={sort === "category_asc" ? "ascending" : sort === "category_desc" ? "descending" : "none"}>
        <SortHeaderButton field="category" label="구분" sort={sort} onSort={onSort} />
      </th>
      <th scope="col" aria-sort={sort === "rrn_asc" ? "ascending" : sort === "rrn_desc" ? "descending" : "none"}>
        <SortHeaderButton field="rrn" label="주민번호" sort={sort} onSort={onSort} />
      </th>
      <th scope="col">연락처 · 주소</th>
      <th scope="col">상담단계</th>
      <th scope="col">최근 상담</th>
      <th scope="col" aria-sort={dateHeaderAriaSort}>
        <span className="customer-th-sort-group">
          <SortHeaderButton field="created" label="등록일" sort={sort} onSort={onSort} />
          <span className="customer-th-sep">/</span>
          <SortHeaderButton field="updated" label="수정일" sort={sort} onSort={onSort} />
        </span>
      </th>
      <th scope="col">빠른 등록 · 상세</th>
    </tr></thead><tbody>{rows}</tbody></table>
  </div>;
}
