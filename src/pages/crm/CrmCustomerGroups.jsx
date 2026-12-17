/* eslint-disable react/prop-types */
import { useEffect, useId, useRef, useState } from "react";
import { Alert, Button, Checkbox, Dialog, ToggleButton, ToggleButtonGroup, useMediaQuery } from "@mui/material";
import { crmDelete, crmError, crmGet, crmPost, crmPut } from "@/services/crm-service";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { CustomerField } from "./CustomerReference";
import { Pages, State, useCrm } from "./CrmShared";
import { GROUP_COLORS, GROUP_MEMBER_LIMIT, GROUP_SPLIT_MAX_SIZE, GROUP_SPLIT_PRESETS, GROUP_SPLIT_RECOMMENDED, buildSplitPreview, residentPrefix } from "./customer-group-options";
import { useCustomerSelection } from "./use-customer-selection";
import Icon from "./ContractDesignIcon";
import "./customer-group-studio.css";

const path = "/customer-groups";
const candidatesPath = `${path}/candidates/search`;
const searchExamples = ["김**, 보험고객", "퍼미션, 관악", "현대홈쇼핑, 지점장"];
const groupSorts = {
  created_desc: "최근 등록순", updated_desc: "최근 수정순", name_asc: "이름순", rrn_asc: "주민번호순",
};

function GroupColorField({ value, onChange, disabled, label }) {
  const options = value === "teal" ? { ...GROUP_COLORS, teal: "청록" } : GROUP_COLORS;
  return <CustomerField inputProps={{ "aria-label": label }} options={options} value={value} onChange={onChange} disabled={disabled} />;
}

const emptySearch = { q: "", logic: "AND", sort: "created_desc", only_nonmembers: false };
const memberMap = customers => new Map(customers.map(customer => [customer.id, customer]));

function GroupDot({ color }) {
  return <span className="customer-popup-group-dot" data-group-color={color || "green"} aria-hidden="true" />;
}

function GroupEditor({ draft, setDraft, busy, setBusy, setError, confirmDelete, setConfirmDelete, dirty, onOpenSplit, onFilter, onDelete }) {
  const [query, setQuery] = useState(emptySearch);
  const [page, setPage] = useState(1);
  const [result, setResult] = useState(null);
  const ids = [...draft.members.keys()];
  const searchKey = JSON.stringify({ ...query, page, customer_ids: query.only_nonmembers ? ids : [] });
  const pageData = result?.key === searchKey ? result.data : null;
  const ready = !busy && !confirmDelete;
  const groupBlockedReason = busy ? '그룹 정보를 처리하고 있습니다.' : '그룹 삭제를 확인하거나 취소한 뒤 진행해 주세요.';
  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      crmPost(candidatesPath, JSON.parse(searchKey)).then(data => {
        if (current) setResult({ key: searchKey, data });
      }).catch(error => {
        if (current) setResult({ key: searchKey, error: crmError(error) });
      });
    }, 180);
    return () => { current = false; clearTimeout(timer); };
  }, [searchKey]);

  function updateSearch(patch) {
    setQuery(old => ({ ...old, ...patch }));
    setPage(1);
  }
  function updateMembers(members) {
    if (members.size > GROUP_MEMBER_LIMIT) {
      setError("한 그룹에는 고객을 최대 10,000명까지 등록할 수 있습니다.");
      return;
    }
    setError("");
    setDraft(old => ({ ...old, members }));
    if (query.only_nonmembers) setPage(1);
  }
  const items = pageData?.items ?? [];
  const candidates = new Map(items.map(c => [c.id, c]));
  const selection = useCustomerSelection(searchKey, ready ? items : [], ids, (next) => {
    const members = new Map();
    for (const id of next) {
      const customer = draft.members.get(id) || candidates.get(id);
      if (customer) members.set(id, customer);
    }
    updateMembers(members);
  });

  async function bulk(action) {
    setBusy(true);
    setError("");
    try {
      const { items } = await crmPost(candidatesPath, { ...query, customer_ids: ids, action });
      const members = new Map(draft.members);
      for (const customer of items) {
        if (action === "add") members.set(customer.id, customer);
        else members.delete(customer.id);
      }
      updateMembers(members);
    } catch (error) { setError(crmError(error)); }
    finally { setBusy(false); }
  }

  const memberCount = `${ids.length.toLocaleString()}명`;
  return <>
    <div className="customer-popup-group-editor-heading">
      <div className="group-editor-identity">
        <GroupDot color={draft.color} />
        <input data-guide-field="name" aria-label="그룹 이름" maxLength={100} value={draft.name} disabled={!ready} onChange={e => setDraft(old => ({ ...old, name: e.target.value }))} />
        <span className="group-count">{memberCount}</span>
      </div>
      <div className="group-editor-actions">
        <GroupColorField label="그룹 색상" value={draft.color} disabled={!ready} onChange={color => setDraft(old => ({ ...old, color }))} />
        {draft.id && ids.length > 1 && (
          <Button
            className="group-split"
            data-disabled-reason={!ready ? groupBlockedReason : '저장하지 않은 그룹 변경 사항이 있습니다. 먼저 저장해 주세요.'} disabled={!ready || dirty}
            title={dirty ? "변경사항을 먼저 저장한 뒤 분할할 수 있습니다." : "그룹을 일정 인원씩 나눕니다"}
            onClick={onOpenSplit}
          >
            <Icon name="split" />
            그룹 분할
          </Button>
        )}
        {draft.id && <Button data-disabled-reason={groupBlockedReason} disabled={!ready} onClick={onFilter}>이 그룹만 메인 보기</Button>}
        {draft.id && <Button className="group-delete" aria-busy={busy} disabled={busy} onClick={() => confirmDelete ? onDelete() : setConfirmDelete(true)}>{confirmDelete ? "삭제 확인" : "그룹 삭제"}</Button>}
      </div>
    </div>
    {draft.id && ids.length > GROUP_SPLIT_RECOMMENDED && (
      <div className="group-split-banner" role="status">
        <div>
          <strong>카카오톡 대량 발송 주의 ({ids.length.toLocaleString()}명)</strong>
          <p>
            한 번에 많은 인원에게 보조개톡을 발송하면 카카오톡 경고가 발생할 수 있습니다. {GROUP_SPLIT_RECOMMENDED.toLocaleString()}명 이하로 그룹을 나누어 발송하세요.
            {dirty ? " (변경사항 저장 후 분할 가능)" : ""}
          </p>
        </div>
        <Button data-disabled-reason={!ready ? groupBlockedReason : '저장하지 않은 그룹 변경 사항이 있습니다. 먼저 저장해 주세요.'} disabled={!ready || dirty} onClick={onOpenSplit}>
          <Icon name="split" />
          {GROUP_SPLIT_RECOMMENDED.toLocaleString()}명씩 분할하기
        </Button>
      </div>
    )}
    {confirmDelete && <Alert severity="warning">이 그룹을 삭제할까요? 고객 정보는 유지됩니다.</Alert>}
    <section className="group-member-box" aria-label="소속 고객">
      <div className="group-studio-controls">
        <div className="group-member-heading"><Icon name="person" /><strong>선택된 그룹 소속 고객 상자</strong><span className="group-count">{memberCount}</span></div>
        <Button data-disabled-reason={!ready ? groupBlockedReason : "그룹에 등록된 고객이 없습니다."} disabled={!ready || !ids.length} onClick={() => updateMembers(new Map())}>전체 비우기</Button>
      </div>
      {ids.length ? <div className="customer-selection-tray" aria-label="그룹 소속 고객 목록" tabIndex={0}>
        {[...draft.members.values()].map(c => <span className="group-member-chip" key={c.id}>
          <span className="group-member-initial" aria-hidden="true">{c.name?.slice(0, 1)}</span>
          <span>{c.name}{c.archived ? " (보관)" : ""}</span>
          {residentPrefix(c.resident_number) && <small>{residentPrefix(c.resident_number)}</small>}
          <button type="button" data-disabled-reason={groupBlockedReason} disabled={!ready} aria-label={`${c.name} 그룹에서 제외`} onClick={() => {
            const members = new Map(draft.members);
            members.delete(c.id);
            updateMembers(members);
          }}>×</button>
        </span>)}
      </div> : <p>소속 고객이 없습니다. 아래에서 검색 후 선택해 추가하세요.</p>}
    </section>
    <section className="group-search-box" aria-label="그룹 고객 검색">
      <div className="group-search-options">
        <div className="group-search-input">
          <Icon name="search" />
          <CustomerField inputProps={{ "aria-label": "추가할 고객 검색", maxLength: 200 }} placeholder="예: 김**, 보험고객 / 현대홈쇼핑, 지점장 / 760113-1" value={query.q} onChange={q => updateSearch({ q })} disabled={!ready} />
          <button type="button" aria-label="검색어 지우기" data-disabled-reason={!ready ? groupBlockedReason : '지울 검색어가 없습니다.'} disabled={!ready || !query.q} onClick={() => updateSearch({ q: "" })}><Icon name="close" /></button>
        </div>
        <div className="group-search-filters">
          <ToggleButtonGroup exclusive value={query.logic} aria-label="검색 조건 조합" size="small" data-disabled-reason={groupBlockedReason} disabled={!ready} onChange={(_, logic) => { if (logic) updateSearch({ logic }); }}>
            <ToggleButton value="AND" aria-label="모든 조건 (AND)">AND</ToggleButton>
            <ToggleButton value="OR" aria-label="하나 이상 (OR)">OR</ToggleButton>
          </ToggleButtonGroup>
          <CustomerField inputProps={{ "aria-label": "검색 고객 정렬" }} value={query.sort} options={groupSorts} onChange={sort => updateSearch({ sort })} disabled={!ready} />
        </div>
      </div>
      <div className="group-studio-controls group-search-examples">
        <div>{searchExamples.map(q => <button key={q} type="button" data-disabled-reason={groupBlockedReason} disabled={!ready} onClick={() => updateSearch({ q, logic: "AND" })}>{q}</button>)}</div>
        <label><input type="checkbox" checked={query.only_nonmembers} disabled={!ready} onChange={e => updateSearch({ only_nonmembers: e.target.checked })} />미소속만</label>
      </div>
    </section>
    <section className="group-candidate-box" aria-label="그룹 고객 검색 결과">
      <div className="group-studio-controls group-results-heading">
        <strong aria-live="polite">검색 결과 <span>{pageData ? `${pageData.total.toLocaleString()}명` : "—"}</span></strong>
        <div>
          <Button className="group-bulk-add" data-disabled-reason={!ready ? groupBlockedReason : '추가할 고객이 검색되지 않았습니다.'} disabled={!ready || !pageData?.total} onClick={() => bulk("add")}><Icon name="check" />검색 고객 전체 추가</Button>
          <Button className="group-bulk-remove" data-disabled-reason={!ready ? groupBlockedReason : !ids.length ? '그룹에 등록된 고객이 없습니다.' : query.only_nonmembers ? '미소속만 필터를 해제해 주세요.' : '검색 결과에 고객이 없습니다.'} disabled={!ready || !pageData?.total || !ids.length || query.only_nonmembers} onClick={() => bulk("remove")}>일괄 제외</Button>
        </div>
      </div>
      <div className="group-candidate-list" aria-label="검색 고객">
        <State resource={{ loading: result?.key !== searchKey, error: result?.key === searchKey ? result.error : "" }} />
        {pageData?.total === 0 && <p>검색 조건에 일치하는 고객이 없습니다.</p>}
        {items.map(c => {
          const member = draft.members.has(c.id);
          return <div className="group-candidate-row" key={c.id} {...selection.row(c.id)} data-selected={member || undefined}>
            <Checkbox size="small" inputProps={{ "aria-label": `${c.name} 그룹 소속` }} disabled={!ready} checked={member} onChange={e => selection.change(c.id, e.target.checked, e.nativeEvent.shiftKey)} />
            {residentPrefix(c.resident_number) && <span className="customer-list-rrn">{residentPrefix(c.resident_number)}</span>}
            <strong>{c.name}</strong>{c.alias && <span className="group-candidate-alias" title={c.alias}>{c.alias}</span>}
            <span className="group-candidate-status">{member ? "소속됨 ✓" : "미소속"}</span>
          </div>;
        })}
      </div>
      <Pages data={pageData} onChange={setPage} />
    </section>
  </>;
}

function GroupSplitDialog({ draft, busy, onClose, onConfirm }) {
  const splitTitleId = useId();
  const totalCount = draft?.members?.size || 0;
  const defaultChunk = totalCount > GROUP_SPLIT_RECOMMENDED ? GROUP_SPLIT_RECOMMENDED : Math.max(1, Math.min(GROUP_SPLIT_RECOMMENDED, Math.ceil(totalCount / 2)));
  const [chunkInput, setChunkInput] = useState(String(defaultChunk));
  const [namePrefix, setNamePrefix] = useState(() => (draft?.name || "").slice(0, 90));
  const [deleteOriginal, setDeleteOriginal] = useState(false);

  const preview = buildSplitPreview(totalCount, Number(chunkInput), namePrefix);

  return (
    <Dialog
      open
      maxWidth={false}
      slotProps={{ paper: { className: "crm-customer-dialog group-split-dialog" } }}
      aria-labelledby={splitTitleId}
      onClose={() => !busy && onClose()}
    >
      <header className="group-studio-header">
        <div className="group-studio-header-icon"><Icon name="split" /></div>
        <div className="group-studio-heading">
          <div><h2 id={splitTitleId}>그룹 인원별 자동 분할</h2><span>카톡 발송 안전</span></div>
          <p>{draft.name} ({totalCount.toLocaleString()}명) · 이름 가나다순 배분</p>
        </div>
        <button type="button" aria-label="그룹 분할 닫기" onClick={onClose} aria-busy={busy} disabled={busy}><Icon name="close" /></button>
      </header>
      <div className="group-split-body">
        <div className="group-split-field">
          <strong>분할 인원 단위</strong>
          <div className="group-split-presets" role="group" aria-label="추천 분할 인원">
            {GROUP_SPLIT_PRESETS.map(size => (
              <button
                key={size}
                type="button"
                aria-busy={busy} disabled={busy}
                aria-pressed={Number(chunkInput) === size}
                onClick={() => setChunkInput(String(size))}
              >
                {size.toLocaleString()}명{size === GROUP_SPLIT_RECOMMENDED ? " (권장)" : ""}
              </button>
            ))}
            <label className="group-split-custom">
              <span>직접 입력</span>
              <input
                type="number"
                aria-label="그룹당 최대 인원"
                min={1}
                max={GROUP_SPLIT_MAX_SIZE}
                value={chunkInput}
                disabled={busy}
                onChange={e => setChunkInput(e.target.value)}
              />
              <span>명</span>
            </label>
          </div>
          <small>카카오톡 경고 예방을 위해 보조개톡은 그룹당 {GROUP_SPLIT_RECOMMENDED.toLocaleString()}명 이하 분할 발송을 권장합니다.</small>
        </div>

        <div className="group-split-field">
          <label htmlFor="group-split-prefix"><strong>새 그룹 이름 접두사</strong></label>
          <input
            id="group-split-prefix"
            className="group-split-prefix-input"
            maxLength={90}
            value={namePrefix}
            disabled={busy}
            placeholder="예: 11월 안내 고객"
            onChange={e => setNamePrefix(e.target.value)}
          />
          <small>생성 형식: &quot;{(namePrefix || "").trim() || draft.name} (1)&quot;, &quot;(2)&quot;, …</small>
        </div>

        <div className="group-split-field">
          <strong>원본 그룹 처리</strong>
          <div className="group-split-modes" role="radiogroup" aria-label="원본 그룹 처리 방식">
            <label className="group-split-mode" data-selected={!deleteOriginal || undefined}>
              <input
                type="radio"
                name="split-original-mode"
                checked={!deleteOriginal}
                disabled={busy}
                onChange={() => setDeleteOriginal(false)}
              />
              <div>
                <strong>원본 그룹 유지 (권장)</strong>
                <small>기존 그룹을 남기고 분할 그룹을 추가 생성합니다.</small>
              </div>
            </label>
            <label className="group-split-mode" data-selected={deleteOriginal || undefined}>
              <input
                type="radio"
                name="split-original-mode"
                checked={deleteOriginal}
                disabled={busy}
                onChange={() => setDeleteOriginal(true)}
              />
              <div>
                <strong>원본 그룹 삭제</strong>
                <small>분할 완료 후 기존 그룹을 삭제합니다. (고객 정보 유지)</small>
              </div>
            </label>
          </div>
        </div>

        {!preview.valid ? (
          <Alert severity="warning">{preview.reason}</Alert>
        ) : (
          <div className="group-split-preview" aria-label="분할 미리보기">
            <div className="group-split-preview-head">
              <strong>분할 미리보기</strong>
              <span>총 {totalCount.toLocaleString()}명 → {preview.chunks.length}개 그룹</span>
            </div>
            <div className="group-split-preview-list">
              {preview.chunks.map(chunk => (
                <div className="group-split-preview-item" key={chunk.index}>
                  <GroupDot color={draft.color} />
                  <span>{chunk.name}</span>
                  <small>{chunk.count.toLocaleString()}명</small>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
      <footer className="group-studio-footer group-split-footer">
        <Button aria-busy={busy} disabled={busy} onClick={onClose}>취소</Button>
        <Button
          className="group-save"
          aria-busy={Boolean(busy)} data-disabled-reason="미리보기의 오류를 먼저 수정해 주세요."
          disabled={busy || !preview.valid}
          onClick={() => onConfirm({
            version: draft.version,
            chunk_size: Number(chunkInput),
            name_prefix: namePrefix.trim(),
            delete_original: deleteOriginal,
          })}
        >
          <Icon name="split" />
          {busy ? "분할 중…" : preview.valid ? `${preview.chunks.length}개 그룹으로 분할하기` : "분할하기"}
        </Button>
      </footer>
    </Dialog>
  );
}

export default function CrmCustomerGroups({ selectedCustomers, onClose, onFilter, onChanged }) {
  const titleId = useId();
  const mobile = useMediaQuery("(max-width: 1023px)");
  const groups = useCrm(path);
  const [pending, setPending] = useState(selectedCustomers);
  const [pane, setPane] = useState("groups");
  const [newName, setNewName] = useState("");
  const [newColor, setNewColor] = useState("green");
  const [draft, setDraft] = useState(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [splitOpen, setSplitOpen] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const panesRef = useRef(null);
  useEffect(() => {
    if (mobile && panesRef.current) panesRef.current.scrollTop = 0;
  }, [mobile, pane]);

  const dirty = draft && (draft.name !== draft.savedName || draft.color !== draft.savedColor ||
    draft.members.size !== draft.savedIds.size || [...draft.members.keys()].some(id => !draft.savedIds.has(id)));
  function allowDiscard() {
    return !dirty || window.confirm("저장하지 않은 변경사항이 있습니다. 변경사항을 버릴까요?");
  }
  function close() {
    if (!busy && allowDiscard()) onClose();
  }
  function asDraft(group, additional = []) {
    const members = memberMap(group.customers);
    const savedIds = new Set(members.keys());
    for (const customer of additional) if (!members.has(customer.id)) members.set(customer.id, customer);
    const color = group.color || "green";
    return { ...group, members, savedIds, color, savedColor: color, savedName: group.id ? group.name : "", stagedSelection: additional.length > 0 };
  }
  function showDraft(group) {
    setConfirmDelete(false);
    setDraft(group);
    setPane("members");
  }
  async function openEditor(id) {
    if (id === draft?.id) { setPane("members"); return; }
    if (!allowDiscard()) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const group = await crmGet(`${path}/${id}`);
      const withPending = asDraft(group, pending);
      if (withPending.members.size > GROUP_MEMBER_LIMIT) {
        setError("선택한 고객을 포함하면 10,000명을 초과합니다. 기존 소속을 먼저 줄이거나 다른 그룹을 선택해 주세요.");
        showDraft(asDraft(group));
      } else {
        showDraft(withPending);
      }
    } catch (e) { setError(crmError(e)); }
    finally { setBusy(false); }
  }
  function createDraft() {
    if (!newName.trim() || !allowDiscard()) return;
    setError(""); setNotice("");
    showDraft(asDraft({ name: newName.trim(), color: newColor, customers: [] }, pending));
  }
  async function save(remove = false) {
    if (busy || !draft || (!remove && (!draft.name.trim() || draft.members.size > GROUP_MEMBER_LIMIT))) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const groupPath = `${path}/${draft.id}`;
      const data = { name: draft.name.trim(), color: draft.color, customer_ids: [...draft.members.keys()] };
      if (remove) {
        await crmDelete(groupPath, { version: draft.version });
        setDraft(null);
        setPane("groups");
      } else {
        const saved = draft.id ? await crmPut(groupPath, { ...data, version: draft.version }) : await crmPost(path, data);
        if (!draft.id) setNewName("");
        setDraft(asDraft(saved));
        if (draft.stagedSelection) setPending([]);
      }
      setNotice(remove ? "고객 그룹을 삭제했습니다." : "고객 그룹을 저장했습니다.");
      setConfirmDelete(false);
      groups.reload();
      onChanged(remove ? draft.id : undefined);
    } catch (e) { setError(crmError(e)); }
    finally { setBusy(false); }
  }
  async function executeSplit(splitPayload) {
    if (busy || !draft?.id || dirty) return;
    setBusy(true); setError(""); setNotice("");
    try {
      const result = await crmPost(`${path}/${draft.id}/split`, splitPayload);
      setSplitOpen(false);
      if (splitPayload.delete_original) {
        const firstId = result.created_groups?.[0]?.id;
        if (firstId) {
          const firstGroup = await crmGet(`${path}/${firstId}`);
          setDraft(asDraft(firstGroup));
        } else {
          setDraft(null);
          setPane("groups");
        }
      }
      setNotice(
        `'${draft.name}' 그룹을 ${result.chunk_size.toLocaleString()}명씩 ${result.created_groups.length}개 그룹으로 분할했습니다.`,
      );
      groups.reload();
      onChanged(splitPayload.delete_original ? draft.id : undefined);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return <Dialog slotProps={{ paper: { className: "crm-customer-dialog crm-customer-groups-dialog" } }} open fullWidth maxWidth={false} aria-labelledby={titleId} onClose={close}>
    <header className="group-studio-header">
      <div className="group-studio-header-icon"><Icon name="folder" /></div>
      <div className="group-studio-heading">
        <div><h2 id={titleId}>스마트 고객 그룹 관리</h2><span>1,000명+ 다중선택</span></div>
        <p>그룹 생성·색상 지정부터 다중 조건(김**, 보험고객) 검색 및 일괄 추가·제외</p>
      </div>
      <button type="button" aria-label="스마트 고객 그룹 관리 닫기" onClick={close} aria-busy={busy} disabled={busy}><Icon name="close" /></button>
    </header>
    {pending.length > 0 && !draft?.stagedSelection && <Alert className="group-studio-message" severity="info">선택한 고객 {pending.length}명입니다. 등록할 그룹을 선택하거나 새로 만드세요.</Alert>}
    <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    {notice && <Alert className="group-studio-message" severity="success">{notice}</Alert>}
    {mobile && <div className="group-studio-tabs" role="group" aria-label="그룹 관리 화면">
      <Button aria-pressed={pane === "groups"} onClick={() => setPane("groups")}><Icon name="folder" />1. 그룹 선택·생성</Button>
      <Button aria-pressed={pane === "members"} data-disabled-reason="수정할 그룹을 먼저 선택해 주세요." disabled={!draft} onClick={() => setPane("members")}><Icon name="user_plus" />2. 멤버 검색·추가</Button>
    </div>}
    <div ref={panesRef} className="customer-popup-group-studio" data-pane={pane}>
      <aside>
        <div className="customer-popup-group-list-top">
          <div className="customer-popup-group-list-heading"><div><strong>내 고객 그룹 목록</strong><small>그룹 클릭 시 멤버 관리</small></div><span className="group-count">{groups.data?.items?.length ?? 0}개 그룹</span></div>
          <form className="customer-popup-group-create" onSubmit={e => { e.preventDefault(); createDraft(); }}>
            <strong><Icon name="folder_plus" />+ 새 그룹 만들기</strong>
            <CustomerField data-guide-field="newName" inputProps={{ "aria-label": "새 그룹 이름", maxLength: 100 }} placeholder="그룹명 입력 (예: 11월 암보험 리모델링)" value={newName} onChange={setNewName} disabled={busy} />
            <div><GroupColorField label="새 그룹 색상" value={newColor} onChange={setNewColor} disabled={busy} />
              <button type="submit" aria-busy={Boolean(busy)} data-disabled-reason="새 그룹 이름을 입력해 주세요." data-focus-field="newName" disabled={busy || !newName.trim()}>생성</button></div>
          </form>
          <State resource={groups} />
          <div className="customer-popup-group-list">{groups.data?.items?.map(group => <button type="button" key={group.id} aria-busy={busy} disabled={busy} aria-pressed={draft?.id === group.id} onClick={() => openEditor(group.id)}><GroupDot color={group.color} /><strong>{group.name}</strong><small data-large={group.customer_count > GROUP_SPLIT_RECOMMENDED || undefined}>{group.customer_count.toLocaleString()}명</small></button>)}</div>
        </div>
        <p className="customer-popup-group-help">💡 여기서 만든 그룹은 <strong>고객 그룹 필터 바</strong>와 <strong>보조개톡 발송 그룹</strong>에 연동됩니다.</p>
      </aside>
      <section className="group-studio-editor" aria-label="그룹 편집">
        {draft ? <GroupEditor key={draft.id ?? "new"} draft={draft} setDraft={setDraft} busy={busy} setBusy={setBusy} setError={setError}
          confirmDelete={confirmDelete} setConfirmDelete={setConfirmDelete} dirty={Boolean(dirty)} onOpenSplit={() => setSplitOpen(true)} onDelete={() => save(true)}
          onFilter={() => { if (allowDiscard()) onFilter(draft.id); }} /> : <p>그룹을 선택하면 소속 고객을 확인하고 추가·제외할 수 있습니다.</p>}
        <footer className="group-studio-footer">
          <Button aria-busy={busy} disabled={busy} onClick={close}>그룹 설정 완료</Button>
          {confirmDelete ? <Button aria-busy={busy} disabled={busy} onClick={() => setConfirmDelete(false)}>삭제 취소</Button> :
            draft && <Button className="group-save" aria-busy={Boolean(busy)} data-disabled-reason={!draft.name.trim() ? '그룹 이름을 입력해 주세요.' : !dirty ? '변경된 내용이 없습니다.' : '그룹에 등록할 수 있는 인원을 초과했습니다.'} data-focus-field={!draft.name.trim()?'name':null} disabled={busy || !dirty || !draft.name.trim() || draft.members.size > GROUP_MEMBER_LIMIT} onClick={() => save()}><Icon name="save" />{busy ? "처리 중…" : "그룹 변경사항 저장"}</Button>}
        </footer>
      </section>
    </div>
    {splitOpen && draft?.id && (
      <GroupSplitDialog
        draft={draft}
        busy={busy}
        onClose={() => setSplitOpen(false)}
        onConfirm={executeSplit}
      />
    )}
  </Dialog>;
}
