/* eslint-disable react/prop-types */
import { useState } from "react";
import { Button, Checkbox } from "@mui/material";
import { Link } from "react-router-dom";
import Icon from "./ContractDesignIcon";
import { Directions } from "./CrmShared";
import { customerAddressDisplay } from "./customer-address-display";
import { STAGES, formatPhone, localDateTime } from "./crm-utils";
import { customerSortState, nextCustomerSort, residentPrefix } from "./customer-group-options";
import { hasMedicalInfo } from "./CrmCustomerQuickActions";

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

function CustomerListEntry({ customer: c, cards, checked, selection, onDetails, onQuickAction, groupColors, canInsurerRegister }) {
  const address = customerAddressDisplay(c);
  const prefix = residentPrefix(c.resident_number);
  const [copyStatus, setCopyStatus] = useState("");
  const detail = event => {
    if (!event.metaKey && !event.ctrlKey && !event.shiftKey && event.button === 0) {
      event.preventDefault();
      onDetails();
    }
  };
  const checkbox = <Checkbox size="small" checked={checked} onChange={e => selection.change(c.id, e.target.checked, e.nativeEvent.shiftKey)} inputProps={{ "aria-label": `${c.name} 고객 선택` }} />;
  const name = <Link className="customer-list-name" to={`/crm/customers/${c.id}`} onClick={detail}>{c.name}</Link>;
  const notes = <>{c.alias && <small>{c.alias}</small>}{c.memo && <small title={c.memo}>{c.memo}</small>}</>;
  const rrn = prefix ? <span className="customer-list-rrn">{prefix}</span> : null;
  const stage = <span className={`crm-customer-stage crm-customer-stage--${c.stage}`}>{STAGES[c.stage] || "미확인"}</span>;
  const contracts = <span className="customer-list-contracts">계약 {c.contract_count || 0}건</span>;
  const groups = <>{c.do_not_contact && <span className="crm-customer-stop">연락 중단</span>}{c.groups?.map(group => <span className="customer-list-group" data-group-color={groupColors.get(group.id) || "green"} key={group.id}>{group.name}</span>)}</>;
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
  const dates = <div className="customer-list-dates">{[["수정", c.updated_at], ["등록", c.created_at]].map(([label, value]) => <span key={label}>{label} <time dateTime={value || undefined}>{value ? localDateTime(value).replace("T", " ") : "—"}</time></span>)}</div>;
  const actions = <div className="customer-list-actions">
    {!c.archived && onQuickAction && <>
      <Button className="customer-quick-btn customer-quick-btn--appointment" onClick={() => onQuickAction("appointment", c)}><Icon name="calendar" />약속</Button>
      <Button className={`customer-quick-btn customer-quick-btn--medical${hasMedicalInfo(c) ? " has-data" : ""}`} title={c.medical_history || "병력·복약 이력 등록"} onClick={() => onQuickAction("medical", c)}><Icon name="document" />병력</Button>
      <Button className="customer-quick-btn customer-quick-btn--consultation" onClick={() => onQuickAction("consultation", c)}><Icon name="message_plus" />상담</Button>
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
    {c.phone && cards && <Button component="a" href={`tel:${c.phone.replace(/[^\d+]/g, "")}`}><Icon name="phone" />전화</Button>}
    <Button component={Link} to={`/crm/customers/${c.id}`} onClick={detail}>상세</Button>
    <Directions location={c.location || {}} />
  </div>;
  const row = { ...selection.row(c.id), "data-selected": checked || undefined };
  if (cards) return <article className="customer-list-card" {...row}>
    <div className="customer-list-card-heading"><div>{checkbox}{name}{rrn}</div><div>{stage}{contracts}</div></div>
    <div className="customer-list-card-body">{contact}{notes}<div className="customer-list-badges">{groups}</div></div>
    <div className="customer-list-card-footer">{dates}{actions}</div>
  </article>;
  return <tr {...row}>
    <td>{checkbox}</td><td>{name}{notes}</td><td>{rrn ?? "—"}</td><td>{contact}</td>
    <td><div className="customer-list-badges">{stage}{contracts}{groups}</div></td><td>{dates}</td><td>{actions}</td>
  </tr>;
}

export default function CrmCustomerList({ cards, customers, sort = "created_desc", onSort, ...entry }) {
  const rows = customers.map(customer => <CustomerListEntry key={customer.id} customer={customer} cards={cards}
    checked={entry.selectedIds.has(customer.id)} onDetails={() => entry.onDetails(customer)}
    onQuickAction={entry.onQuickAction} selection={entry.selection} groupColors={entry.groupColors}
    canInsurerRegister={entry.canInsurerRegister} />);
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
        <SortHeaderButton field="rrn" label="주민번호" sort={sort} onSort={onSort} />
      </div>
      <div className="customer-list-cards">{rows}</div>
    </>;
  }
  return <div className="customer-list-table-wrap" role="region" aria-label="고객 테이블" tabIndex={0}>
    <table className="customer-list-table"><thead><tr>
      <th scope="col">선택</th>
      <th scope="col" aria-sort={sort === "name_asc" ? "ascending" : sort === "name_desc" ? "descending" : "none"}>
        <span className="customer-th-sort-group">
          <SortHeaderButton field="name" label="고객명" sort={sort} onSort={onSort} />
          <span className="customer-th-sub">· 별칭/메모</span>
        </span>
      </th>
      <th scope="col" aria-sort={sort === "rrn_asc" ? "ascending" : sort === "rrn_desc" ? "descending" : "none"}>
        <SortHeaderButton field="rrn" label="주민번호" sort={sort} onSort={onSort} />
      </th>
      <th scope="col">연락처 · 주소</th>
      <th scope="col">소속 그룹 · 상담단계</th>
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
