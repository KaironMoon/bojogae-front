/* eslint-disable react/prop-types */
import { useCallback, useEffect, useId, useMemo, useState } from "react";
import { Alert, Button, Dialog, Link as MuiLink } from "@mui/material";
import OpenInNewRoundedIcon from "@mui/icons-material/OpenInNewRounded";
import RefreshRoundedIcon from "@mui/icons-material/RefreshRounded";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import { crmDeleteCustomers, crmError, crmGet, crmPut } from "@/services/crm-service";
import { CustomerPopupHeader } from "./CustomerReference";
import ContractDesignIcon from "./ContractDesignIcon";
import { STAGES, formatPhone, localDateTime } from "./crm-utils";
import {
  filterDuplicateAliasGroups,
  residentPrefix,
  suggestDistinctAliases,
} from "./customer-group-options";

export default function CrmDuplicateAliasesModal({ open, onClose, onChanged }) {
  const titleId = useId();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [drafts, setDrafts] = useState({});
  const [confirmDeleteId, setConfirmDeleteId] = useState(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const response = await crmGet("/customers/duplicate-aliases");
      setData(response);
      const nextDrafts = {};
      for (const group of response.groups || []) {
        for (const customer of group.customers || []) {
          nextDrafts[customer.id] = customer.alias || "";
        }
      }
      setDrafts(nextDrafts);
      setConfirmDeleteId(null);
    } catch (err) {
      setError(crmError(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (open) {
      setNotice("");
      setSearch("");
      load();
    }
  }, [open, load]);

  const groups = useMemo(() => data?.groups || [], [data]);
  const visibleGroups = useMemo(
    () => filterDuplicateAliasGroups(groups, search),
    [groups, search],
  );
  const allAliases = useMemo(() => groups.map((group) => group.alias), [groups]);

  async function saveAlias(customer, nextValue) {
    const trimmed = (nextValue ?? "").trim();
    if (trimmed.length > 20) {
      setError("카톡대화명은 최대 20자까지 입력할 수 있습니다.");
      return;
    }
    setBusyId(customer.id);
    setError("");
    setNotice("");
    setConfirmDeleteId(null);
    try {
      await crmPut(`/customers/${customer.id}/alias`, {
        alias: trimmed,
        version: customer.version,
      });
      setNotice(
        trimmed
          ? `${customer.name} 고객의 카톡대화명을 '${trimmed}'(으)로 변경했습니다.`
          : `${customer.name} 고객의 카톡대화명을 비웠습니다.`,
      );
      await load();
      onChanged?.();
    } catch (err) {
      setError(crmError(err));
    } finally {
      setBusyId(null);
    }
  }

  async function deleteCustomer(customer) {
    setBusyId(customer.id);
    setError("");
    setNotice("");
    try {
      await crmDeleteCustomers([{ id: customer.id, version: customer.version }]);
      setConfirmDeleteId(null);
      setNotice(`${customer.name} 고객을 삭제했습니다.`);
      await load();
      onChanged?.();
    } catch (err) {
      setError(crmError(err));
    } finally {
      setBusyId(null);
    }
  }

  function applySuggestedAliases(group) {
    const suggestions = suggestDistinctAliases(group.alias, group.customers, allAliases);
    setDrafts((current) => ({ ...current, ...suggestions }));
    setNotice(
      `'${group.alias}' 그룹에 구분용 대화명을 채웠습니다. 각 항목의 [저장] 버튼을 눌러 반영해 주세요.`,
    );
  }

  const busy = busyId !== null;

  return (
    <>
      <Dialog
        open={open}
        onClose={busy ? undefined : onClose}
        aria-labelledby={titleId}
        maxWidth="md"
        fullWidth
        slotProps={{
          paper: {
            className: "crm-customer-dialog crm-dup-alias-dialog",
            sx: {
              width: "min(920px, calc(100% - 24px))",
              maxWidth: "min(920px, calc(100% - 24px))",
              maxHeight: "90vh",
              m: 1.5,
            },
          },
        }}
      >
        <CustomerPopupHeader
          id={titleId}
          icon="message"
          title="중복 카톡대화명 정리"
          description="보조개톡 자동매칭 오류를 막기 위해 동일한 카톡대화명을 가진 고객을 한 번에 확인하고 정리합니다."
          onClose={onClose}
          busy={busy}
          badge
        />

        <div className="customer-ref-modal-body">
          <div className="crm-dup-alias-toolbar">
            <div className="crm-dup-alias-summary">
              <span className="crm-dup-alias-pill">
                중복 대화명 <strong>{data?.total_groups ?? 0}건</strong>
              </span>
              <span className="crm-dup-alias-pill">
                대상 고객 <strong>{data?.total_customers ?? 0}명</strong>
              </span>
            </div>
            <div className="crm-dup-alias-search">
              <input
                type="search"
                aria-label="중복 카톡대화명 검색"
                placeholder="대화명 · 고객명 · 연락처 · 메모 검색"
                value={search}
                onChange={(event) => setSearch(event.target.value)}
              />
              <Button
                size="small"
                variant="outlined"
                startIcon={<RefreshRoundedIcon />}
                data-disabled-reason="정보를 불러오고 있습니다. 조회가 끝난 후 다시 시도해 주세요." disabled={loading || busy}
                onClick={load}
              >
                새로고침
              </Button>
            </div>
          </div>

          <Alert severity="info" sx={{ borderRadius: "14px" }}>
            각 중복 그룹에서 <strong>1명만 남기고</strong> 나머지 고객의 대화명을 수정하거나 비우거나, 불필요한 중복 고객을 삭제하면 중복이 해소됩니다. 계약이나 첨부파일이 연결된 고객은 안전을 위해 바로 삭제할 수 없으므로 대화명을 변경하거나 비워 주세요.
          </Alert>

          {notice && (
            <Alert severity="success" onClose={() => setNotice("")} sx={{ borderRadius: "14px" }}>
              {notice}
            </Alert>
          )}

          {loading ? (
            <div className="crm-dup-alias-empty">중복된 카톡대화명을 조회하는 중입니다…</div>
          ) : groups.length === 0 ? (
            <div className="crm-dup-alias-empty crm-dup-alias-empty--clear">
              <strong>중복된 카톡대화명이 없습니다.</strong>
              <p>현재 모든 활성 고객의 카톡대화명이 고유하게 정리되어 있습니다.</p>
            </div>
          ) : visibleGroups.length === 0 ? (
            <div className="crm-dup-alias-empty">
              검색 조건과 일치하는 중복 대화명이 없습니다.
            </div>
          ) : (
            <div className="crm-dup-alias-groups">
              {visibleGroups.map((group) => (
                <section key={group.alias} className="crm-dup-alias-group">
                  <header className="crm-dup-alias-group-head">
                    <div className="crm-dup-alias-group-title">
                      <span className="crm-dup-alias-badge">{group.alias}</span>
                      <strong>{group.count}명 중복</strong>
                    </div>
                    <Button
                      size="small"
                      variant="outlined"
                      aria-busy={busy} disabled={busy}
                      onClick={() => applySuggestedAliases(group)}
                    >
                      구분명 자동 채우기
                    </Button>
                  </header>

                  <div className="crm-dup-alias-rows">
                    {group.customers.map((customer) => {
                      const draftValue = drafts[customer.id] ?? customer.alias ?? "";
                      const trimmedDraft = draftValue.trim();
                      const currentAlias = (customer.alias || "").trim();
                      const changed = trimmedDraft !== currentAlias;
                      const isRowBusy = busyId === customer.id;
                      const confirmingDelete = confirmDeleteId === customer.id;
                      const rrn = residentPrefix(customer.resident_number);

                      return (
                        <article key={customer.id} className="crm-dup-alias-row">
                          <div className="crm-dup-alias-info">
                            <div className="crm-dup-alias-info-top">
                              <MuiLink
                                href={`/crm/customers/${customer.id}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="crm-dup-alias-name"
                              >
                                {customer.name}
                                <OpenInNewRoundedIcon sx={{ fontSize: 13 }} />
                              </MuiLink>
                              <span className={`crm-customer-stage crm-customer-stage--${customer.stage}`}>
                                {STAGES[customer.stage] || "미확인"}
                              </span>
                              {rrn && <span className="customer-list-rrn">{rrn}</span>}
                              {customer.contract_count > 0 && (
                                <span className="customer-list-contracts">
                                  계약 {customer.contract_count}건
                                </span>
                              )}
                              {customer.attachment_count > 0 && (
                                <span className="crm-dup-alias-attach">
                                  첨부 {customer.attachment_count}건
                                </span>
                              )}
                              {(customer.groups || []).map((g) => (
                                <span
                                  key={g.id}
                                  className="customer-list-group"
                                  data-group-color={g.color || "green"}
                                >
                                  {g.name}
                                </span>
                              ))}
                            </div>

                            <div className="crm-dup-alias-meta">
                              <span>
                                {customer.phone ? formatPhone(customer.phone) : "연락처 미등록"}
                              </span>
                              {customer.location?.address && (
                                <span>{customer.location.address}</span>
                              )}
                              {customer.updated_at && (
                                <span>
                                  수정 {localDateTime(customer.updated_at).replace("T", " ")}
                                </span>
                              )}
                            </div>

                            {customer.memo && (
                              <p className="crm-dup-alias-memo" title={customer.memo}>
                                메모: {customer.memo}
                              </p>
                            )}
                          </div>

                          <div className="crm-dup-alias-controls">
                            <div className="crm-dup-alias-input-wrap">
                              <input
                                type="text"
                                aria-label={`${customer.name} 카톡대화명`}
                                maxLength={20}
                                value={draftValue}
                                disabled={busy}
                                placeholder="카톡대화명 (비우면 매칭 해제)"
                                onChange={(event) => {
                                  const next = event.target.value;
                                  setDrafts((current) => ({ ...current, [customer.id]: next }));
                                }}
                                onKeyDown={(event) => {
                                  if (event.key === "Enter" && changed && !busy) {
                                    event.preventDefault();
                                    saveAlias(customer, draftValue);
                                  }
                                }}
                              />
                              <small>{draftValue.length}/20</small>
                            </div>

                            <div className="crm-dup-alias-actions">
                              <Button
                                size="small"
                                variant="contained"
                                aria-busy={Boolean(busy)} data-disabled-reason="변경된 내용이 없습니다."
                                disabled={busy || !changed}
                                onClick={() => saveAlias(customer, draftValue)}
                              >
                                {isRowBusy ? "저장 중…" : "저장"}
                              </Button>
                              <Button
                                size="small"
                                variant="outlined"
                                data-disabled-reason={busy ? '고객 정보를 처리하고 있습니다.' : '등록된 별칭이 없습니다.'} disabled={busy || !currentAlias}
                                onClick={() => saveAlias(customer, "")}
                              >
                                비우기
                              </Button>
                              {confirmingDelete ? (
                                <>
                                  <Button
                                    size="small"
                                    color="error"
                                    variant="contained"
                                    aria-busy={busy} disabled={busy}
                                    onClick={() => deleteCustomer(customer)}
                                  >
                                    삭제 확인
                                  </Button>
                                  <Button
                                    size="small"
                                    variant="outlined"
                                    aria-busy={busy} disabled={busy}
                                    onClick={() => setConfirmDeleteId(null)}
                                  >
                                    취소
                                  </Button>
                                </>
                              ) : (
                                <Button
                                  size="small"
                                  className="crm-dup-alias-delete"
                                  startIcon={<ContractDesignIcon name="trash" />}
                                  data-disabled-reason={busy ? '고객 정보를 처리하고 있습니다.' : '계약 또는 첨부파일이 연결되어 삭제할 수 없습니다.'} disabled={busy || !customer.can_delete}
                                  title={
                                    customer.can_delete
                                      ? "중복 고객 삭제"
                                      : "계약 또는 첨부파일이 연결되어 삭제할 수 없습니다."
                                  }
                                  onClick={() => setConfirmDeleteId(customer.id)}
                                >
                                  {customer.can_delete ? "삭제" : "계약·첨부 연결됨"}
                                </Button>
                              )}
                            </div>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          )}
        </div>

        <footer className="customer-ref-modal-footer">
          <span>
            대화명 변경·비우기 또는 삭제는 즉시 저장되며, 보조개톡 매칭에 바로 반영됩니다.
          </span>
          <button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>
            닫기
          </button>
        </footer>
      </Dialog>

      <ErrorNoticeDialog message={error} onClose={() => setError("")} />
    </>
  );
}
