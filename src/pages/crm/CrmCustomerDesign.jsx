import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { customerAddressDisplay } from "./customer-address-display";
import CustomerCategoryField from "./CustomerCategoryField";
import { CustomerField } from "./CustomerReference";
/* eslint-disable react/prop-types */
import { useEffect, useState } from "react";
import { Button, Checkbox, Drawer, FormControlLabel } from "@mui/material";
import { Link } from "react-router-dom";
import Icon from "./ContractDesignIcon";
import CustomerDocuments from "./CustomerDocuments";
import { ContractForm } from "./CrmForms";
import { Directions, LocationFields } from "./CrmShared";
import { customerDefaults } from "./customer-defaults";
import { BIRTH_CALENDARS, GENDERS, STAGES, METHODS, RESULTS, MAINTENANCE, CYCLES, TASK_STATUS, money, dateTime, formatPhone, hasNavigableLocation, canShowPlanHgaGiftRegisterRowAction, today } from "./crm-utils";
import { crmGet, crmPut, crmPost, crmError, crmSyncContractsFromCoverage, crmTerminateContract, crmRestoreContract, crmDeleteContracts } from "@/services/crm-service";
import {
  formatAppointmentSyncMessage,
  syncAppointmentTaskWithGoogle,
} from "@/services/google-calendar-service";
import { useAuth } from "@/auth/AuthContext";
import { ensurePlanHgaSession, getPlanHgaStatus } from "@/services/planhga-service";
import { PlanHgaPullDialog, PlanHgaPushDialog, PlanHgaSetupDialog } from "./PlanHgaDialogs";
import PlanHgaGiftTalkDialog from "./PlanHgaGiftTalkDialog";
import PlanHgaGiftRegisterDialog from "./PlanHgaGiftRegisterDialog";
import { buildKoneScheduleDraftFromTask } from "@/services/kone-service";
import { KoneCustomerRegisterDialog, KoneScheduleRegisterDialog } from "./KoneDialogs";
import {
  DesignRequestDialog,
  MEDICATION_OPTIONS,
  QuickAppointmentDialog,
  normalizeMedications,
} from "./CrmCustomerQuickActions";
import CrmTalkComposeDialog from "./CrmTalkComposeDialog";
import { PortalCustomerInviteDialog } from "./PortalCustomerInviteButton";
import { buildCustomerTalkDraft } from "./crm-talk-drafts";
import {
  CustomerConsentPanel,
  SensitiveInfoNotice,
  hasFullResidentNumber,
  maskResidentNumbers,
} from "./CrmPrivacyControls";
import "./crm-customers.css";
import "./customer-popup-reference.css";

export function PlanHgaConsultationSyncBadge({ item, canUsePlanHga = false, onSync }) {
  if (!canUsePlanHga || !item) return null;
  if (item.planhga_synced_at) {
    return (
      <span style={{ fontSize: 12, fontWeight: 700, color: "#006E43" }}>
        PlanHGA 동기화됨{item.planhga_business_status_nm ? ` (${item.planhga_business_status_nm})` : ""}
      </span>
    );
  }
  if (item.planhga_source) {
    return (
      <span style={{ fontSize: 12, fontWeight: 700, color: "#2563EB" }}>
        PlanHGA 불러옴{item.planhga_business_status_nm ? ` (${item.planhga_business_status_nm})` : ""}
      </span>
    );
  }
  if (item.planhga_sync_error) {
    return (
      <span style={{ display: "inline-flex", alignItems: "center", gap: 6, flexWrap: "wrap" }}>
        <span style={{ fontSize: 12, fontWeight: 700, color: "#B91C1C" }}>PlanHGA 동기화 실패</span>
        {onSync && (
          <Button
            size="small"
            color="error"
            variant="outlined"
            sx={{ py: 0, px: 1, minHeight: 24, fontSize: 12, fontWeight: 700 }}
            onClick={() => onSync(item)}
          >
            다시 동기화
          </Button>
        )}
      </span>
    );
  }
  if (!onSync) return null;
  return (
    <Button
      size="small"
      variant="text"
      sx={{ py: 0, px: 0.75, minHeight: 24, fontSize: 12, fontWeight: 700 }}
      onClick={() => onSync(item)}
    >
      PlanHGA 동기화
    </Button>
  );
}

export function CustomerConsultationTimeline({ items = [], canUsePlanHga = false, onSyncPlanHga }) {
  return <div className="crm-customer-timeline" aria-label="최근 상담 내역">
    {!items.length && <p className="crm-customer-timeline-empty">등록된 상담 이력이 없습니다.</p>}
    {items.map(h => <article className="crm-customer-timeline-item" key={h.id}>
      <span className="crm-customer-timeline-dot" aria-hidden="true" />
      <div className="crm-customer-timeline-content">
        <p>{h.content}</p>
        <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", marginTop: 2 }}>
          {h.status_label && <span className="crm-consultation-status-pill">{h.status_label}</span>}
          <small>{[METHODS[h.method], RESULTS[h.result]].filter(Boolean).join(" · ")}</small>
          <PlanHgaConsultationSyncBadge item={h} canUsePlanHga={canUsePlanHga} onSync={onSyncPlanHga} />
        </div>
        {h.contract_id && <Link to={`/crm/contracts/${h.contract_id}`}>관련 계약</Link>}
      </div>
      <time dateTime={h.occurred_at}>{dateTime(h.occurred_at)}</time>
    </article>)}
  </div>;
}

export function CustomerContractPreview({
  contracts,
  customerId,
  onAdd,
  onSyncCoverage,
  syncingCoverage = false,
  onTerminate,
  onRestore,
  onDelete,
  actingContractId = null,
  disabled = false,
}) {
  return <div className="crm-customer-contract-preview">
    {(onAdd || onSyncCoverage) && (
      <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
        {onAdd && <Button variant="outlined" size="small" aria-busy={Boolean(disabled)} disabled={disabled} onClick={onAdd} startIcon={<Icon name="folder_plus" />}>보험 계약 추가</Button>}
        {onSyncCoverage && <Button variant="outlined" size="small" disabled={disabled || syncingCoverage} onClick={onSyncCoverage}>{syncingCoverage ? "가져오는 중..." : "보장분석 PDF 가져오기"}</Button>}
      </div>
    )}
    {!contracts?.total && <p className="crm-customer-timeline-empty">연결된 보험 계약이 없습니다.</p>}
    {contracts?.items?.slice(0, 5).map(c => {
      const isHidden = ["TERMINATED", "LAPSED"].includes(c.maintenance) || (c.origin === "NEW" && ["DRAFT", "DECLINED", "WITHDRAWN"].includes(c.progress));
      const isTerminated = c.maintenance === "TERMINATED" || c.maintenance === "LAPSED" || c.progress === "WITHDRAWN";
      const busyRow = actingContractId === c.id;
      return <div className="crm-customer-contract-item" key={c.id} style={{ flexDirection: "column", alignItems: "stretch", gap: 6 }}>
        <Link to={`/crm/contracts/${c.id}`} style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, textDecoration: "none", color: "inherit" }}>
          <div><small>{c.insurer} · {c.origin === "NEW" ? "담당 설계사 가입" : "기존 보험"}</small><strong>{c.product || "상품명 미등록"}</strong><span>{c.premium == null ? "보험료 미확인" : `${money(c.premium)}원`} · {CYCLES[c.payment_cycle] || "납입주기 미확인"}</span></div>
          <span className="crm-customer-contract-status">{isHidden ? `${MAINTENANCE[c.maintenance] || "해지"} · 지갑 숨김` : (MAINTENANCE[c.maintenance] || "유지 상태 미확인")}</span>
        </Link>
        {!disabled && !c.archived && (onTerminate || onRestore || onDelete) && (
          <div style={{ display: "flex", gap: 6, justifyContent: "flex-end", flexWrap: "wrap" }}>
            {onTerminate && !isTerminated && (
              <Button size="small" color="warning" variant="text" disabled={busyRow} sx={{ py: 0, minHeight: 22, fontSize: 12 }} onClick={(e) => { e.stopPropagation(); onTerminate(c); }}>해지(지갑숨김)</Button>
            )}
            {onRestore && isTerminated && (
              <Button size="small" color="success" variant="text" disabled={busyRow} sx={{ py: 0, minHeight: 22, fontSize: 12 }} onClick={(e) => { e.stopPropagation(); onRestore(c); }}>유지 복원</Button>
            )}
            {onDelete && (
              <Button size="small" color="error" variant="text" disabled={busyRow} sx={{ py: 0, minHeight: 22, fontSize: 12 }} onClick={(e) => { e.stopPropagation(); onDelete(c); }}>삭제</Button>
            )}
          </div>
        )}
      </div>;
    })}
    <Link className="crm-customer-contract-all" to={`/crm/contracts?customer_id=${customerId}`}>전체 연결 계약 보기{contracts?.total != null && ` (${contracts.total}건)`}</Link>
  </div>;
}

export function CustomerDesignDrawer(props) {
  return props.customer ? <CustomerDrawerContent key={props.customer.id} {...props} /> : null;
}
function CustomerDrawerContent({ customer, onClose, onSaved, onDelete, onPrevious, onNext }) {
  const [data, setData] = useState(null);
  const [version, setVersion] = useState(null);
  const [savedAddress, setSavedAddress] = useState(customer);
  const [groups, setGroups] = useState([]);
  const [history, setHistory] = useState([]);
  const [visits, setVisits] = useState([]);
  const [contracts, setContracts] = useState(null);
  const [contractFormOpen, setContractFormOpen] = useState(false);
  const [method, setMethod] = useState("PHONE");
  const [result, setResult] = useState("CONNECTED");
  const [note, setNote] = useState("");
  const { user } = useAuth();
  const canUsePlanHga = Boolean(user?.can_use_planhga);
  const canUseKone = Boolean(user?.can_use_kone);
  const [planhgaStatus, setPlanHgaStatus] = useState(null);
  const [planhgaSetupOpen, setPlanHgaSetupOpen] = useState(false);
  const [planhgaPullOpen, setPlanHgaPullOpen] = useState(false);
  const [planhgaPushConsultation, setPlanHgaPushConsultation] = useState(null);
  const [planhgaNotice, setPlanHgaNotice] = useState("");
  const [koneOpen, setKoneOpen] = useState(false);
  const [koneLinked, setKoneLinked] = useState(Boolean(customer?.kone_linked));
  const [koneScheduleDraft, setKoneScheduleDraft] = useState(null);
  const [designRequestOpen, setDesignRequestOpen] = useState(false);
  const [appointmentOpen, setAppointmentOpen] = useState(false);
  const [visitNotice, setVisitNotice] = useState("");
  const [confirmDeleteVisitId, setConfirmDeleteVisitId] = useState(null);
  const [talkOpen, setTalkOpen] = useState(false);
  const [portalInviteOpen, setPortalInviteOpen] = useState(false);
  const [portalNotice, setPortalNotice] = useState("");
  const [contractSyncBusy, setContractSyncBusy] = useState(false);
  const [contractActionId, setContractActionId] = useState(null);
  const [contractNotice, setContractNotice] = useState("");
  const [giftTalkOpen, setGiftTalkOpen] = useState(false);
  const [giftRegisterOpen, setGiftRegisterOpen] = useState(false);
  const [giftRegistered, setGiftRegistered] = useState(Boolean(customer?.planhga_gift_registered));
  const [birthPreview, setBirthPreview] = useState(null);
  const [identityDirty, setIdentityDirty] = useState(false);
  const [tagsText, setTagsText] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    if (!canUsePlanHga) return;
    let active = true;
    getPlanHgaStatus()
      .then((s) => {
        if (!active) return;
        setPlanHgaStatus(s);
        if (s?.configured && !s?.session_active && s?.last_error !== "planhga_invalid_credentials") {
          ensurePlanHgaSession()
            .then((res) => {
              if (active && res?.connection) setPlanHgaStatus(res.connection);
            })
            .catch(() => {});
        }
      })
      .catch(() => {});
    return () => { active = false; };
  }, [canUsePlanHga]);
  const sortVisits = (items = []) =>
    items
      .filter((t) => t.kind === "VISIT")
      .sort((a, b) => {
        const ap = a.status === "PENDING" ? 0 : 1;
        const bp = b.status === "PENDING" ? 0 : 1;
        if (ap !== bp) return ap - bp;
        if (ap === 0) return String(a.due_date || "").localeCompare(String(b.due_date || ""));
        return (b.id || 0) - (a.id || 0);
      })
      .slice(0, 5);
  useEffect(() => {
    let active = true;
    crmGet(`/customers/${customer.id}`).then(c => {
      if (!active) return;
      setData(Object.fromEntries(Object.entries(customerDefaults).map(([key, fallback]) => [key, c[key] ?? fallback])));
      setTagsText((c.tags || []).join(", "));
      setSavedAddress(c);
      setKoneLinked(Boolean(c.kone_linked));
      setGiftRegistered(Boolean(c.planhga_gift_registered));
      setVersion(c.version); setHistory(c.consultations || []); setContracts(c.contracts);
      setVisits(sortVisits(c.tasks?.items || []));
    }).catch(e => { if (active) setError(crmError(e)); });
    crmGet('/customer-groups').then(async result => Promise.all(result.items.map(g => crmGet(`/customer-groups/${g.id}`)))).then(items => { if (active) setGroups(items); }).catch(e => { if (active) setError(crmError(e)); });
    return () => { active = false; };
  }, [customer.id]);
  const set = (key, value) => {
    if (["gender", "birth_raw", "birth_calendar", "birth_is_leap_month", "birth_century"].includes(key)) {
      setIdentityDirty(true);
    }
    if (key === "resident_number_manual" && value) setBirthPreview(null);
    setData(old => ({
      ...old,
      [key]: value,
      ...(key === "received_raw" ? { received_date: null } : {}),
      ...(key === "birth_raw" ? { birth_date: null, birth_century: null } : {}),
      ...(key === "birth_calendar" && !old.birth_raw && old.birth_date ? { birth_raw: old.birth_date } : {}),
      ...(key === "birth_calendar" && value !== "LUNAR" ? { birth_is_leap_month: false } : {}),
    }));
  };
  const birthRaw = data?.birth_raw;
  const birthDate = data?.birth_date;
  const birthCalendar = data?.birth_calendar;
  const birthIsLeapMonth = data?.birth_is_leap_month;
  const birthCentury = data?.birth_century;
  const gender = data?.gender;
  const residentNumberManual = data?.resident_number_manual;
  useEffect(() => {
    if (!identityDirty || residentNumberManual || (!birthRaw && !birthDate)) {
      setBirthPreview(null);
      return undefined;
    }
    let active = true;
    const timer = setTimeout(async () => {
      try {
        const result = await crmPost("/customer-identity/normalize", {
          birth_raw: birthRaw,
          birth_date: birthDate,
          birth_calendar: birthCalendar,
          birth_is_leap_month: birthIsLeapMonth,
          birth_century: birthCentury,
          gender,
        });
        if (active) setBirthPreview(result);
      } catch {
        /* Keep editing unblocked when preview normalization fails. */
      }
    }, 300);
    return () => { active = false; clearTimeout(timer); };
  }, [identityDirty, birthRaw, birthDate, birthCalendar, birthIsLeapMonth, birthCentury, gender, residentNumberManual]);
  async function run(action) { setBusy(true); setError(""); try { await action(); } catch (e) { setError(crmError(e)); } finally { setBusy(false); } }
  const save = () => run(async () => { await crmPut(`/customers/${customer.id}`, { ...data, version }); onSaved(); });
  const toggleGroup = group => run(async () => {
    const ids = group.customers.map(c => c.id);
    await crmPut(`/customer-groups/${group.id}`, { name: group.name, version: group.version, customer_ids: ids.includes(customer.id) ? ids.filter(id => id !== customer.id) : [...ids, customer.id] });
    const updated = await crmGet(`/customer-groups/${group.id}`);
    setGroups(old => old.map(g => g.id === group.id ? updated : g));
  });
  const addNote = () => run(async () => {
    const created = await crmPost(`/customers/${customer.id}/consultations`, { occurred_at: new Date().toISOString(), method, result, content: note, contract_id: null });
    const updated = await crmGet(`/customers/${customer.id}`); setHistory(updated.consultations || []); setNote("");
    if (canUsePlanHga && planhgaStatus?.configured && created?.id) {
      setPlanHgaPushConsultation(created);
    }
  });
  const handleVisitAction = (visit, command) => run(async () => {
    setVisitNotice("");
    const updated = await crmPost(`/tasks/${visit.id}/action`, { version: visit.version, command });
    if (command === "ARCHIVE") {
      setVisits((prev) => prev.filter((item) => item.id !== visit.id));
      setConfirmDeleteVisitId(null);
    } else {
      setVisits((prev) => prev.map((item) => (item.id === visit.id ? { ...item, ...updated } : item)));
    }
    const syncResult = await syncAppointmentTaskWithGoogle({
      taskId: visit.id,
      action: command === "PENDING" ? "UPSERT" : "DELETE",
    });
    const actionKind =
      command === "ARCHIVE"
        ? "DELETE"
        : command === "CANCEL"
          ? "CANCEL"
          : "RESTORE";
    setVisitNotice(
      formatAppointmentSyncMessage({
        customerName: data?.name || customer.name,
        kind: "VISIT",
        action: actionKind,
        syncResult,
      }),
    );
  });
  const address = data && JSON.stringify(data.location) !== JSON.stringify(savedAddress.location)
    ? { state: "pending", label: "주소 변경사항 저장 필요" }
    : customerAddressDisplay(savedAddress);
  return <>
  <Drawer sx={{ zIndex: theme => theme.zIndex.modal }} anchor="right" open onClose={busy ? undefined : onClose} slotProps={{ paper: { className: "crm-customer-drawer", role: "dialog", "aria-modal": true, "aria-labelledby": "customer-drawer-title" } }}>
    <header className="customer-popup-drawer-header">
      <div className="customer-popup-customer-heading">
        <span className="crm-customer-avatar">{customer.name?.slice(0, 1)}</span>
        <div><div className="customer-popup-title-line"><h2 id="customer-drawer-title">{customer.name}{customer.alias && ` (${customer.alias})`}</h2><span className="crm-customer-drawer-stage">{STAGES[data?.stage || customer.stage]}</span></div><p>/crm/customers/{customer.id} · 고객 상세 워크스페이스</p></div>
      </div>
      <nav><button type="button" aria-busy={Boolean(busy)} data-disabled-reason="첫 번째 항목입니다." disabled={busy || !onPrevious} onClick={onPrevious} aria-label="이전 고객"><Icon name="up" /></button><button type="button" aria-busy={Boolean(busy)} data-disabled-reason="마지막 항목입니다." disabled={busy || !onNext} onClick={onNext} aria-label="다음 고객"><Icon name="down" /></button><button type="button" aria-busy={busy} disabled={busy} onClick={onClose} aria-label="고객 상세 닫기"><Icon name="close" /></button></nav>
    </header>
    <div className="crm-customer-drawer-body">
      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
      <div className="customer-popup-launchers">
        <Link to="/proposals"><Icon name="sparkles" /><span>AI 보고서 생성</span></Link>
        <Link to="/claims/new"><Icon name="receipt" /><span>보험금 청구서</span></Link>
        <button type="button" aria-busy={Boolean(busy)} data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다." disabled={busy || customer.archived} onClick={() => setTalkOpen(true)}><Icon name="message" /><span>보조개톡 발송</span></button>
        <button
          type="button"
          className="customer-popup-portal-launcher"
          aria-busy={Boolean(busy)}
          data-disabled-reason="보관된 항목은 복원한 후 사용할 수 있습니다."
          disabled={busy || customer.archived}
          onClick={() => setPortalInviteOpen(true)}
        >
          <Icon name="smartphone" />
          <span>1:1상담</span>
        </button>
        {canUsePlanHga && !customer.archived && (
          <button
            type="button"
            className="customer-popup-gift-launcher"
            aria-busy={Boolean(busy)}
            disabled={busy}
            onClick={() => setGiftTalkOpen(true)}
          >
            <Icon name="image" />
            <span>사은품톡</span>
          </button>
        )}
        {canUsePlanHga && canShowPlanHgaGiftRegisterRowAction({ ...customer, ...(data || {}) }) && (
          <button
            type="button"
            className={`customer-popup-gift-register-launcher${giftRegistered ? " is-registered" : ""}`}
            aria-busy={Boolean(busy)}
            disabled={busy}
            onClick={() => setGiftRegisterOpen(true)}
          >
            <Icon name={giftRegistered ? "check" : "gift"} />
            <span>{giftRegistered ? "사은품 등록됨" : "사은품 등록"}</span>
          </button>
        )}
        {canUseKone && !customer.archived && (
          <button
            type="button"
            className={`customer-popup-kone-launcher${koneLinked ? " is-linked" : ""}`}
            aria-busy={Boolean(busy)}
            disabled={busy}
            onClick={() => setKoneOpen(true)}
          >
            <Icon name={koneLinked ? "check" : "user_plus"} />
            <span>{koneLinked ? "K-one 등록됨" : "K-one 등록"}</span>
          </button>
        )}
        <Directions label={<><Icon name="navigation" /><span>방문 길찾기</span></>} location={data?.location || customer.location || {}} />
        <button type="button" className="customer-popup-design-launcher" onClick={() => setDesignRequestOpen(true)}><Icon name="sparkles" /><span>설계 의뢰</span></button>
      </div>
      {portalNotice && (
        <p role="status" style={{ fontSize: 12, color: "#0369a1", fontWeight: 700, margin: "4px 0 0" }}>
          {portalNotice}
        </p>
      )}
      <section><div className="customer-popup-section-heading"><h3><Icon name="folder" />소속 고객 그룹 (클릭하여 배정/해제)</h3><small>즉시 반영</small></div><div className="customer-popup-group-toggles">{groups.map(g => <button type="button" key={g.id} aria-busy={Boolean(busy)} data-disabled-reason={customer.archived ? "보관된 항목은 복원한 후 사용할 수 있습니다." : '고객 정보를 먼저 불러와 주세요.'} disabled={busy || customer.archived || !data} aria-pressed={g.customers.some(c => c.id === customer.id)} onClick={() => toggleGroup(g)}><span aria-hidden="true">●</span> {g.name} <span aria-hidden="true">{g.customers.some(c => c.id === customer.id) ? "✓" : "+"}</span></button>)}{!groups.length && <p>등록된 고객 그룹이 없습니다.</p>}</div></section>
      {!data ? <p role="status">고객 정보를 불러오는 중입니다.</p> : <>
        <section><div className="customer-popup-section-heading customer-popup-section-heading-lined"><h3><Icon name="user_check" />기본 인적사항 · 연락처 · 상담단계 수정</h3><small>수정 후 하단 [저장] 클릭</small></div><div className="crm-customer-form-grid crm-customer-identity-grid">
          <CustomerField data-guide-field="name" label="고객명" required value={data.name} onChange={v => set('name', v)} />
          <CustomerField label="카톡대화명 (보조개톡 매칭용)" value={data.alias} inputProps={{ maxLength: 20 }} onChange={v => set('alias', v)} />
          <CustomerField label="연락처" value={formatPhone(data.phone)} onChange={v => set('phone', v)} />
          <CustomerField label="상담 단계" options={STAGES} value={data.stage} onChange={v => set('stage', v)} />
          <CustomerField label="성별" options={GENDERS} value={data.gender || "UNKNOWN"} onChange={v => set('gender', v)} />
          <CustomerField label="생년월일" placeholder="19850307 / 3월 7일 / 85년생" value={data.birth_raw || data.birth_date || ""} onChange={v => set('birth_raw', v)} />
          <CustomerField label="양력·음력" options={BIRTH_CALENDARS} value={data.birth_calendar || "UNKNOWN"} onChange={v => set('birth_calendar', v)} />
          <CustomerField label="주민번호 앞 7자리" placeholder="850307-1" value={data.resident_number_manual ? data.resident_number : (birthPreview ? birthPreview.resident_number : data.resident_number) || ""} inputProps={{ maxLength: 8 }} onChange={v => { set('resident_number', v); set('resident_number_manual', true); }} />
          <CustomerField label="직업 / 상해급수 메모" value={data.occupation} onChange={v => set('occupation', v)} />
          <CustomerCategoryField label="고객 구분" value={data.customer_category} disabled={customer.archived || busy} onChange={v => set('customer_category', v)} />
          <CustomerField label="접수일" placeholder="20261024 / 10월 24일" value={data.received_raw || data.received_date || ""} inputProps={{ maxLength: 100 }} onChange={v => set('received_raw', v)} />
          <CustomerField label="유입 경로" placeholder="예: 현대홈쇼핑 DB, 기존고객 소개" value={data.source} onChange={v => set('source', v)} />
          <CustomerField label="태그 (쉼표 구분)" placeholder="예: 현대홈쇼핑, 암보장보완" value={tagsText} onChange={v => { setTagsText(v); set('tags', v.split(",").map(t => t.trim()).filter(Boolean)); }} />
        </div>
        {/^[0-9]{6}$/.test(data.birth_raw || "") && (
          <div style={{ marginTop: 8 }}>
            <CustomerField
              label="출생 연도 확인 (선택)"
              value={data.birth_century ?? ""}
              options={{
                "": birthPreview?.birth_year
                  ? `자동 판별 (${Math.floor(birthPreview.birth_year / 100) * 100}년대 · ${birthPreview.birth_year}년)`
                  : "자동 판별",
                1900: "1900년대",
                2000: "2000년대",
              }}
              onChange={v => set('birth_century', v ? Number(v) : null)}
            />
          </div>
        )}
        <div className="crm-drawer-identity-options">
          {data.birth_calendar === "LUNAR" && (
            <FormControlLabel
              control={<Checkbox size="small" checked={Boolean(data.birth_is_leap_month)} onChange={(e) => set("birth_is_leap_month", e.target.checked)} />}
              label="윤달 생일"
            />
          )}
          <FormControlLabel
            className="crm-drawer-stop-toggle"
            control={<Checkbox size="small" checked={Boolean(data.do_not_contact)} onChange={(e) => set("do_not_contact", e.target.checked)} />}
            label="연락 중단 요청 고객"
          />
          {data.resident_number_manual && (
            <Button size="small" onClick={() => { setIdentityDirty(true); setData(old => ({ ...old, resident_number_manual: false, resident_number: "" })); }}>
              생년월일·성별로 다시 자동 입력
            </Button>
          )}
        </div>
        {birthPreview?.birth_display && (
          <p className="crm-drawer-birth-preview">
            {birthPreview.birth_display}
            {data.birth_calendar === "LUNAR" && birthPreview.birth_date && ` · 양력 ${birthPreview.birth_date.replace(/([0-9]{4})-([0-9]{2})-([0-9]{2})/, "$1년 $2월 $3일")}`}
            {birthPreview.birth_reminder_eligible ? " · 생일 알림에 활용 가능" : " · 생일 알림용 월·일 미확인"}
          </p>
        )}</section>
        <section><div className="customer-popup-section-heading"><h3><Icon name="pin" />방문 주소 및 길찾기 좌표 설정</h3><span className="crm-customer-address-status" data-state={address.state}>{address.label}</span></div><LocationFields customerDesign compact value={data.location} onChange={v => set('location', v)} /><CustomerField inputProps={{ "aria-label": "상세주소", maxLength: 500 }} placeholder="동·호수 등 상세주소 입력" value={data.address_detail} onChange={v => set('address_detail', v)} /></section>
        <section><div className="customer-popup-section-heading customer-popup-section-heading-lined"><h3><Icon name="document" />고객 메모</h3><small>수정 후 하단 [저장] 클릭</small></div><CustomerField multiline minRows={3} inputProps={{ "aria-label": "고객 메모", maxLength: 5000 }} placeholder="가족력, 기왕증(고지사항), 리모델링 희망 담보 등 고객 메모를 자유롭게 기록하세요." value={data.memo} onChange={v => set('memo', v)} /></section>
        <section>
          <div className="customer-popup-section-heading customer-popup-section-heading-lined"><h3><Icon name="clipboard" />병력 · 복약 이력</h3><small>수정 후 하단 [저장] 클릭</small></div>
          <div className="crm-med-field-block" style={{ marginBottom: 8 }}>
            <span className="crm-med-field-label">현재 복용 중인 약 (고고당 · 현재 기준)</span>
            <div className="crm-med-toggles" role="group" aria-label="현재 복용 중인 약">
              {MEDICATION_OPTIONS.map((opt) => {
                const meds = normalizeMedications(data.medical_medications);
                const active = Boolean(meds[opt.key]);
                return (
                  <button
                    key={opt.key}
                    type="button"
                    className="crm-med-toggle"
                    aria-pressed={active}
                    onClick={() => set("medical_medications", { ...meds, [opt.key]: !active })}
                  >
                    <span className="crm-med-check" aria-hidden="true">{active ? "✓" : ""}</span>
                    <span>{opt.label}</span>
                    <small>{active ? "복용 중" : "미복용"}</small>
                  </button>
                );
              })}
            </div>
          </div>
          <CustomerField multiline minRows={2} inputProps={{ "aria-label": "병력 이력", maxLength: 5000 }} placeholder="진단·입원·수술·복약 등 추가 병력 이력을 간단히 기록하세요." value={data.medical_history} onChange={v => set('medical_history', v)} />
          <SensitiveInfoNotice
            compact
            hasRrnWarning={hasFullResidentNumber(data.memo) || hasFullResidentNumber(data.medical_history)}
            onMaskRrn={() => {
              set("memo", maskResidentNumbers(data.memo));
              set("medical_history", maskResidentNumbers(data.medical_history));
            }}
          />
          <CustomerConsentPanel
            customer={{ ...customer, ...data }}
            status={data.sensitive_consent_status || "NONE"}
            consentAt={data.sensitive_consent_at}
            consentNote={data.sensitive_consent_note}
            editable
            onChange={(patch) => setData((old) => ({ ...old, ...patch }))}
          />
        </section>
        <section><div className="customer-popup-section-heading"><h3><Icon name="calendar" />방문 약속</h3><div style={{ display: "flex", alignItems: "center", gap: 8 }}>{!customer.archived && <Button size="small" variant="outlined" sx={{ py: 0, px: 1, minHeight: 24, fontSize: 12, fontWeight: 800 }} onClick={() => setAppointmentOpen(true)}>+ 약속 등록</Button>}<small>{visits.length}건</small></div></div>
          {visitNotice && (
            <p
              role="status"
              style={{
                fontSize: 12,
                color: visitNotice.includes("실패") ? "#b45309" : "#006E43",
                fontWeight: 700,
                margin: "4px 0 8px",
              }}
            >
              {visitNotice}
            </p>
          )}
          {!visits.length ? <p className="crm-customer-timeline-empty">등록된 방문 약속이 없습니다.</p> : (
            <div className="crm-drawer-visits">
              {visits.map((v) => {
                const when = v.due_at ? dateTime(v.due_at) : (v.due_date || "일시 미확인");
                const canNavigate = hasNavigableLocation(v.location);
                const isCancelled = v.status === "CANCELLED";
                const confirmingDelete = confirmDeleteVisitId === v.id;
                return (
                  <article key={v.id} className="crm-drawer-visit-item">
                    <div className="crm-quick-history-meta">
                      <span className={isCancelled ? "crm-quick-history-pill crm-quick-history-pill--cancelled" : "crm-quick-history-pill"}>
                        {isCancelled ? "취소됨" : (TASK_STATUS[v.status] || v.status)}
                      </span>
                      <time>{when}</time>
                    </div>
                    <strong className={`crm-quick-history-title${isCancelled ? " is-cancelled" : ""}`}>{v.title}</strong>
                    {v.location?.address && (
                      <p className="crm-quick-history-body">{v.location.address}</p>
                    )}
                    {v.note && <p className="crm-quick-history-body">{v.note}</p>}
                    {(canNavigate || v.status === "PENDING" || isCancelled || !customer.archived) && (
                      <div className="crm-quick-history-actions">
                        {canNavigate && !isCancelled && (
                          <Directions
                            className="crm-quick-history-directions"
                            label="네이버 길찾기"
                            location={v.location}
                            title={v.location?.address || "약속 장소 네이버 길찾기"}
                          />
                        )}
                        {v.status === "PENDING" && !customer.archived && (
                          <button
                            type="button"
                            className="crm-quick-history-cancel"
                            aria-busy={busy} disabled={busy}
                            onClick={() => handleVisitAction(v, "CANCEL")}
                          >
                            약속 취소
                          </button>
                        )}
                        {isCancelled && !customer.archived && (
                          <button
                            type="button"
                            className="crm-quick-history-restore"
                            aria-busy={busy} disabled={busy}
                            onClick={() => handleVisitAction(v, "PENDING")}
                          >
                            다시 예정으로
                          </button>
                        )}
                        {!customer.archived && (!confirmingDelete ? (
                          <button
                            type="button"
                            className="crm-quick-history-delete"
                            aria-busy={busy} disabled={busy}
                            onClick={() => setConfirmDeleteVisitId(v.id)}
                          >
                            약속 삭제
                          </button>
                        ) : (
                          <>
                            <button
                              type="button"
                              className="crm-quick-history-cancel"
                              aria-busy={busy} disabled={busy}
                              onClick={() => handleVisitAction(v, "ARCHIVE")}
                            >
                              삭제 확인
                            </button>
                            <button
                              type="button"
                              className="crm-quick-history-restore"
                              aria-busy={busy} disabled={busy}
                              onClick={() => setConfirmDeleteVisitId(null)}
                            >
                              취소
                            </button>
                          </>
                        ))}
                      </div>
                    )}
                  </article>
                );
              })}
            </div>
          )}
        </section>
        <section><div className="customer-popup-section-heading"><h3><Icon name="message_plus" />상담 일지 및 최근 상담 이력</h3><div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>{canUsePlanHga && !customer.archived && <Button size="small" variant="outlined" onClick={() => setPlanHgaPullOpen(true)}>PlanHGA 불러오기</Button>}<small>최근 상담: {dateTime(history[0]?.occurred_at)}</small></div></div>{planhgaNotice && <p role="status" style={{ fontSize: 12, color: "#006E43", fontWeight: 700, margin: "4px 0 8px" }}>{planhgaNotice}</p>}<details className="customer-ref-consultation-options"><summary>상담 방식·결과: {METHODS[method]} · {RESULTS[result]}</summary><div className="crm-customer-form-grid"><CustomerField label="상담 방식" options={METHODS} value={method} onChange={setMethod} /><CustomerField label="상담 결과" options={RESULTS} value={result} onChange={setResult} /></div></details><div className="crm-customer-note"><CustomerField data-guide-field="note" multiline minRows={2} inputProps={{ "aria-label": "새 상담 내용" }} placeholder="새로운 상담 내용이나 보장 리모델링 포인트를 입력해 주세요." value={note} onChange={setNote} /><button type="button" aria-busy={Boolean(busy)} data-disabled-reason={customer.archived ? '보관된 고객입니다. 복원 후 상담 내용을 등록해 주세요.' : "상담 내용을 입력해 주세요."} data-focus-field="note" disabled={busy || customer.archived || !note.trim()} onClick={addNote}>상담 일지<br />추가</button></div><CustomerConsultationTimeline
          items={history}
          canUsePlanHga={canUsePlanHga && !customer.archived}
          onSyncPlanHga={(item) => setPlanHgaPushConsultation(item)}
        /></section>
        <section><h3><Icon name="clipboard" />보유 보험 계약<small>{contracts?.total ?? 0}건</small></h3>{contractNotice && <p role="status" style={{ fontSize: 12, color: "#006E43", fontWeight: 700, margin: "4px 0 8px" }}>{contractNotice}</p>}<CustomerContractPreview
          contracts={contracts}
          customerId={customer.id}
          disabled={busy || customer.archived}
          onAdd={() => setContractFormOpen(true)}
          syncingCoverage={contractSyncBusy}
          actingContractId={contractActionId}
          onSyncCoverage={async () => {
            setContractSyncBusy(true);
            setContractNotice("");
            try {
              const res = await crmSyncContractsFromCoverage(customer.id);
              const refreshed = await crmGet(`/customers/${customer.id}`);
              setContracts(refreshed.contracts);
              setContractNotice(
                res.created_count > 0
                  ? `보장분석 PDF(${res.vendor})에서 기존 보험 ${res.created_count}건을 반영했습니다.`
                  : `이미 모든 기존 보험(${res.skipped_count}건)이 등록되어 있습니다.`,
              );
            } catch (e) { setError(crmError(e)); }
            finally { setContractSyncBusy(false); }
          }}
          onTerminate={async (ct) => {
            if (!window.confirm("이 계약을 해지 처리하면 고객 보험 지갑에서 자동으로 숨겨지고 CRM 이력에는 보존됩니다. 해지 처리할까요?")) return;
            setContractActionId(ct.id);
            setContractNotice("");
            try {
              await crmTerminateContract(ct, today());
              const refreshed = await crmGet(`/customers/${customer.id}`);
              setContracts(refreshed.contracts);
              setContractNotice(`'${ct.product || "보험 계약"}'을 해지 처리하여 지갑에서 숨겼습니다.`);
            } catch (e) { setError(crmError(e)); }
            finally { setContractActionId(null); }
          }}
          onRestore={async (ct) => {
            setContractActionId(ct.id);
            setContractNotice("");
            try {
              await crmRestoreContract(ct, today());
              const refreshed = await crmGet(`/customers/${customer.id}`);
              setContracts(refreshed.contracts);
              setContractNotice(`'${ct.product || "보험 계약"}'을 유지 상태로 복원했습니다.`);
            } catch (e) { setError(crmError(e)); }
            finally { setContractActionId(null); }
          }}
          onDelete={async (ct) => {
            if (!window.confirm(`'${ct.product || "보험 계약"}' 계약을 목록에서 완전히 삭제할까요?`)) return;
            setContractActionId(ct.id);
            setContractNotice("");
            try {
              await crmDeleteContracts([{ id: ct.id, version: ct.version }]);
              const refreshed = await crmGet(`/customers/${customer.id}`);
              setContracts(refreshed.contracts);
              setContractNotice(`'${ct.product || "보험 계약"}' 계약을 삭제했습니다.`);
            } catch (e) { setError(crmError(e)); }
            finally { setContractActionId(null); }
          }}
        /></section>
      </>}
      <section><CustomerDocuments compact customerId={customer.id} disabled={customer.archived} onSaved={onSaved} /></section>
      <Button component={Link} to={`/crm/customers/${customer.id}`}>전체 고객 상세</Button>
    </div>
    {contractFormOpen && <ContractForm customerId={customer.id} onClose={() => setContractFormOpen(false)} onSave={async payload => {
      await crmPost("/contracts", payload);
      try {
        const refreshed = await crmGet(`/customers/${customer.id}`);
        setContracts(refreshed.contracts);
      } catch (e) { setError(crmError(e)); }
    }} />}
    {canUsePlanHga && <PlanHgaPullDialog
      open={planhgaPullOpen}
      customerId={customer.id}
      customerName={customer.name}
      onClose={() => setPlanHgaPullOpen(false)}
      onStatusChange={setPlanHgaStatus}
      onOpenSetup={() => setPlanHgaSetupOpen(true)}
      onImported={async (res) => {
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setHistory(refreshed.consultations || []);
        } catch (e) { setError(crmError(e)); }
        setPlanHgaNotice(`PlanHGA에서 상담 이력 ${res?.imported_count || 0}건을 가져왔습니다.`);
      }}
    />}
    {canUsePlanHga && <PlanHgaPushDialog
      open={Boolean(planhgaPushConsultation)}
      customerId={customer.id}
      customerName={customer.name}
      consultation={planhgaPushConsultation}
      onClose={async () => {
        setPlanHgaPushConsultation(null);
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setHistory(refreshed.consultations || []);
        } catch {
          /* ignore background refresh error on close */
        }
      }}
      onStatusChange={setPlanHgaStatus}
      onOpenSetup={() => setPlanHgaSetupOpen(true)}
      onSynced={async (res) => {
        setPlanHgaNotice(`PlanHGA(${res?.business_status_nm || ""})에 상담 내역을 동기화했습니다.`);
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setHistory(refreshed.consultations || []);
        } catch (e) { setError(crmError(e)); }
      }}
    />}
    {canUsePlanHga && <PlanHgaSetupDialog
      open={planhgaSetupOpen}
      status={planhgaStatus}
      onClose={() => setPlanHgaSetupOpen(false)}
      onStatusChange={setPlanHgaStatus}
    />}
    {designRequestOpen && <DesignRequestDialog
      customer={{ ...customer, ...data }}
      onClose={() => setDesignRequestOpen(false)}
    />}
    {appointmentOpen && <QuickAppointmentDialog
      customer={{ ...customer, ...(data || {}) }}
      onClose={() => setAppointmentOpen(false)}
      onChanged={async (msg) => {
        if (msg) setVisitNotice(msg);
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setVisits(sortVisits(refreshed.tasks?.items || []));
        } catch {
          /* ignore background refresh error */
        }
      }}
      onSaved={async (msg, created) => {
        setAppointmentOpen(false);
        if (msg) setVisitNotice(msg);
        if (canUseKone && created) {
          setKoneScheduleDraft(
            buildKoneScheduleDraftFromTask(created, { customerName: data?.name || customer.name }),
          );
        }
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setVisits(sortVisits(refreshed.tasks?.items || []));
        } catch (e) { setError(crmError(e)); }
      }}
    />}
    <footer className="customer-popup-drawer-footer"><button type="button" aria-busy={busy} disabled={busy} onClick={onDelete} className="customer-popup-delete"><Icon name="trash" />고객 삭제</button><div><button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>닫기</button><button type="button" aria-busy={Boolean(busy)} data-disabled-reason={customer.archived ? "보관된 고객입니다. 복원 후 수정할 수 있습니다." : !data ? "고객 정보를 불러오지 못했습니다." : "고객명을 입력해 주세요."} data-focus-field={customer.archived ? undefined : "name"} disabled={busy || customer.archived || !data || !data.name.trim()} onClick={save} className="customer-popup-primary"><Icon name="check" />{busy ? "처리 중…" : "변경사항 저장"}</button></div></footer>
  </Drawer>
  <PortalCustomerInviteDialog
    open={portalInviteOpen}
    customer={{ ...customer, ...(data || {}) }}
    onClose={() => setPortalInviteOpen(false)}
    onSent={(msg) => setPortalNotice(msg)}
    onConsultationLogged={async () => {
      try {
        const refreshed = await crmGet(`/customers/${customer.id}`);
        setHistory(refreshed.consultations || []);
      } catch {
        /* ignore background refresh error */
      }
    }}
  />
  <CrmTalkComposeDialog
    open={talkOpen}
    onClose={() => setTalkOpen(false)}
    heading={`${data?.name || customer.name}님 보조개톡·문자 보내기`}
    recipients={[
      {
        customerId: customer.id,
        name: data?.name || customer.name,
        alias: data?.alias ?? customer.alias ?? "",
        phone: data?.phone ?? customer.phone ?? "",
        archived: customer.archived,
        doNotContact: data?.do_not_contact ?? customer.do_not_contact ?? false,
      },
    ]}
    initialDraft={buildCustomerTalkDraft({ customers: [{ ...customer, ...(data || {}) }] })}
    onConsultationLogged={async () => {
      try {
        const refreshed = await crmGet(`/customers/${customer.id}`);
        setHistory(refreshed.consultations || []);
      } catch {
        /* ignore background refresh error */
      }
    }}
  />
  {canUsePlanHga && (
    <PlanHgaGiftTalkDialog
      open={giftTalkOpen}
      customer={{ ...customer, ...(data || {}) }}
      onClose={() => setGiftTalkOpen(false)}
      onOpenSetup={() => {
        setGiftTalkOpen(false);
        setPlanHgaSetupOpen(true);
      }}
      onSent={(msg) => setPlanHgaNotice(msg)}
      onConsultationLogged={async () => {
        try {
          const refreshed = await crmGet(`/customers/${customer.id}`);
          setHistory(refreshed.consultations || []);
        } catch {
          /* ignore background refresh error */
        }
      }}
    />
  )}
  {canUsePlanHga && (
    <PlanHgaGiftRegisterDialog
      open={giftRegisterOpen}
      customer={{ ...customer, ...(data || {}) }}
      onClose={() => setGiftRegisterOpen(false)}
      onOpenSetup={() => {
        setGiftRegisterOpen(false);
        setPlanHgaSetupOpen(true);
      }}
      onSaved={(res) => {
        setGiftRegistered(true);
        setPlanHgaNotice(
          res?.is_update
            ? `${data?.name || customer.name}님의 PlanH 사은품 정보를 수정했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`
            : `${data?.name || customer.name}님의 PlanH 사은품을 등록했습니다.${res?.gift_nm ? ` (${res.gift_nm})` : ""}`,
        );
        onSaved?.();
      }}
    />
  )}
  {canUseKone && (
    <KoneCustomerRegisterDialog
      open={koneOpen}
      customer={{ ...customer, ...(data || {}) }}
      onClose={() => setKoneOpen(false)}
      onRegistered={(res) => {
        setKoneLinked(true);
        if (!res?.silent) {
          setPlanHgaNotice(
            res?.already_registered
              ? "이미 K-one에 등록된 고객으로 확인되어 연동 상태를 업데이트했습니다."
              : `${data?.name || customer.name}님을 K-one에 등록했습니다.`,
          );
        }
        onSaved?.();
      }}
    />
  )}
  {canUseKone && (
    <KoneScheduleRegisterDialog
      open={Boolean(koneScheduleDraft)}
      initialEvent={koneScheduleDraft}
      onClose={() => setKoneScheduleDraft(null)}
      onRegistered={(res) => {
        setVisitNotice(
          res?.already_registered
            ? "이미 K-one 홈에 동일한 일정이 등록되어 있습니다."
            : "K-one 홈 캘린더에 새 일정을 등록했습니다.",
        );
      }}
    />
  )}
  </>;
}
