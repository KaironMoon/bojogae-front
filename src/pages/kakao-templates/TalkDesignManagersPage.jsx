import { useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import ArrowDownwardRoundedIcon from "@mui/icons-material/ArrowDownwardRounded";
import ArrowUpwardRoundedIcon from "@mui/icons-material/ArrowUpwardRounded";
import DeleteOutlineRoundedIcon from "@mui/icons-material/DeleteOutlineRounded";
import SaveRoundedIcon from "@mui/icons-material/SaveRounded";
import { Alert, Button, CircularProgress } from "@mui/material";
import {
  getTalkDesignManagers,
  saveTalkDesignManagers,
  talkDesignManagersError,
} from "@/services/talk-design-managers-service";
import "./talk-design-managers.css";

const KIND_LABELS = {
  non_life: "손보",
  life: "생보",
  other: "기타",
};

const FILTER_TABS = [
  { key: "all", label: "전체" },
  { key: "non_life", label: "손해보험" },
  { key: "life", label: "생명보험" },
  { key: "other", label: "기타" },
  { key: "configured", label: "등록됨" },
];

const ROLE_OPTIONS = ["담당", "대직자", ""];

export default function TalkDesignManagersPage() {
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [insurers, setInsurers] = useState([]);
  const [items, setItems] = useState([]);
  const [kindFilter, setKindFilter] = useState("all");
  const [insurerQuery, setInsurerQuery] = useState("");
  const [selectedInsurerId, setSelectedInsurerId] = useState("");
  const [draftManagers, setDraftManagers] = useState([]);
  const [dirty, setDirty] = useState(false);
  const [newName, setNewName] = useState("");
  const [newRole, setNewRole] = useState("담당");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError("");
    getTalkDesignManagers(controller.signal)
      .then((data) => {
        if (controller.signal.aborted) return;
        const nextInsurers = Array.isArray(data?.insurers) ? data.insurers : [];
        const nextItems = Array.isArray(data?.items) ? data.items : [];
        setInsurers(nextInsurers);
        setItems(nextItems);
        const firstConfigured = nextItems[0]?.insurer_id;
        const firstId = firstConfigured || nextInsurers[0]?.id || "";
        setSelectedInsurerId(firstId);
        const initialManagers =
          nextItems.find((item) => item.insurer_id === firstId)?.managers || [];
        setDraftManagers(initialManagers.map((m) => ({ ...m })));
        setDirty(false);
      })
      .catch((err) => {
        if (!controller.signal.aborted) {
          setError(talkDesignManagersError(err, "설계 매니저 설정을 불러오지 못했습니다."));
        }
      })
      .finally(() => {
        if (!controller.signal.aborted) setLoading(false);
      });
    return () => controller.abort();
  }, []);

  const assignedByInsurer = useMemo(() => {
    const map = new Map();
    for (const item of items) {
      map.set(item.insurer_id, item);
    }
    return map;
  }, [items]);

  const filteredInsurers = useMemo(() => {
    const q = insurerQuery.trim().toLowerCase();
    return insurers.filter((ins) => {
      if (kindFilter === "configured") {
        if (!(assignedByInsurer.get(ins.id)?.managers?.length)) return false;
      } else if (kindFilter !== "all" && ins.kind !== kindFilter) {
        return false;
      }
      if (q && !(ins.name || "").toLowerCase().includes(q)) return false;
      return true;
    });
  }, [insurers, assignedByInsurer, kindFilter, insurerQuery]);

  const selectedInsurer = useMemo(
    () => insurers.find((ins) => ins.id === selectedInsurerId) || null,
    [insurers, selectedInsurerId],
  );

  const selectInsurer = (insurerId) => {
    if (dirty && insurerId !== selectedInsurerId) {
      if (!window.confirm("저장하지 않은 역할명 변경 사항이 있습니다. 이동하면 변경 내용이 사라집니다. 계속할까요?")) {
        return;
      }
    }
    setSelectedInsurerId(insurerId);
    const saved = assignedByInsurer.get(insurerId)?.managers || [];
    setDraftManagers(saved.map((m) => ({ ...m })));
    setDirty(false);
    setNotice("");
    setError("");
  };

  const applyServerResponse = (data, insurerId) => {
    const nextInsurers = Array.isArray(data?.insurers) ? data.insurers : insurers;
    const nextItems = Array.isArray(data?.items) ? data.items : [];
    setInsurers(nextInsurers);
    setItems(nextItems);
    const saved = nextItems.find((item) => item.insurer_id === insurerId)?.managers || [];
    setDraftManagers(saved.map((m) => ({ ...m })));
    setDirty(false);
  };

  const persistManagers = async (insurerId, nextList, successMessage) => {
    if (!insurerId || saving) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const updated = await saveTalkDesignManagers(insurerId, nextList);
      applyServerResponse(updated, insurerId);
      setNotice(successMessage);
    } catch (err) {
      setError(talkDesignManagersError(err));
    } finally {
      setSaving(false);
    }
  };

  const handleAddManager = async (event) => {
    event?.preventDefault();
    if (!selectedInsurer || saving) return;
    const trimmed = newName.trim();
    if (!trimmed) {
      setError("추가할 설계 매니저의 카카오톡 대화명을 입력해 주세요.");
      return;
    }
    if (
      trimmed.length > 100 ||
      Array.from(trimmed).some((ch) => {
        const code = ch.charCodeAt(0);
        return code < 32 || code === 127;
      })
    ) {
      setError("카카오톡 대화명은 1~100자 이내로 입력해 주세요.");
      return;
    }
    if (draftManagers.some((m) => m.kakao_name === trimmed)) {
      setError("이미 등록된 카카오톡 대화명입니다.");
      return;
    }
    const nextList = [...draftManagers, { kakao_name: trimmed, label: newRole.trim() }];
    setNewName("");
    await persistManagers(
      selectedInsurer.id,
      nextList,
      `${selectedInsurer.name}에 '${trimmed}' 매니저를 등록했습니다.`,
    );
  };

  const handleDeleteManager = async (index) => {
    if (!selectedInsurer || saving) return;
    const removed = draftManagers[index];
    const nextList = draftManagers.filter((_, i) => i !== index);
    await persistManagers(
      selectedInsurer.id,
      nextList,
      removed ? `'${removed.kakao_name}' 매니저를 삭제했습니다.` : "매니저를 삭제했습니다.",
    );
  };

  const handleMoveManager = async (index, delta) => {
    if (!selectedInsurer || saving) return;
    const targetIndex = index + delta;
    if (targetIndex < 0 || targetIndex >= draftManagers.length) return;
    const nextList = [...draftManagers];
    const [moved] = nextList.splice(index, 1);
    nextList.splice(targetIndex, 0, moved);
    await persistManagers(
      selectedInsurer.id,
      nextList,
      `${selectedInsurer.name} 매니저 순서를 변경했습니다.`,
    );
  };

  const handleLabelChange = (index, value) => {
    setDraftManagers((prev) =>
      prev.map((item, i) => (i === index ? { ...item, label: value } : item)),
    );
    setDirty(true);
    setNotice("");
  };

  const handleSaveLabels = async () => {
    if (!selectedInsurer || saving) return;
    await persistManagers(
      selectedInsurer.id,
      draftManagers,
      `${selectedInsurer.name} 설계 매니저 설정을 저장했습니다.`,
    );
  };

  const handleClearInsurer = async () => {
    if (!selectedInsurer || saving || draftManagers.length === 0) return;
    await persistManagers(
      selectedInsurer.id,
      [],
      `${selectedInsurer.name}의 설계 매니저 등록을 모두 비웠습니다.`,
    );
  };

  return (
    <div className="design-managers-page">
      <header className="design-managers-header">
        <div>
          <div className="design-managers-badges">
            <span className="design-managers-badge">보조개톡 실시간 연동</span>
            <span className="design-managers-badge design-managers-badge--blue">
              설계 의뢰 팝업 자동 발송 대상
            </span>
          </div>
          <h1>보험사별 설계 매니저 설정</h1>
          <p>
            보험사별로 설계 매니저의 <strong>카카오톡 대화명</strong>을 등록해 두세요.
            대직자가 있는 경우 여러 명(예: 담당, 대직자)을 함께 등록할 수 있으며, 보조개톡 PC 앱의{" "}
            <strong>[설계 매니저 설정]</strong>에서도 친구 목록에서 바로 고를 수 있습니다.
          </p>
        </div>
        <Button component={Link} to="/crm/customers" variant="outlined" size="small">
          내고객으로 이동
        </Button>
      </header>

      {error && (
        <Alert severity="error" sx={{ mb: 2, borderRadius: "12px" }} onClose={() => setError("")}>
          {error}
        </Alert>
      )}
      {notice && (
        <Alert severity="success" sx={{ mb: 2, borderRadius: "12px" }} onClose={() => setNotice("")}>
          {notice}
        </Alert>
      )}

      {loading ? (
        <div className="design-managers-card" style={{ alignItems: "center", padding: "48px 20px" }}>
          <CircularProgress size={28} />
        </div>
      ) : (
        <div className="design-managers-grid">
          <aside className="design-managers-card">
            <div className="design-managers-card-head">
              <h2>보험사 선택 ({items.length}곳 등록)</h2>
            </div>

            <div className="design-managers-filters" role="tablist" aria-label="보험사 구분">
              {FILTER_TABS.map((tab) => (
                <button
                  key={tab.key}
                  type="button"
                  role="tab"
                  aria-selected={kindFilter === tab.key}
                  className={`design-managers-filter-btn${kindFilter === tab.key ? " is-active" : ""}`}
                  onClick={() => setKindFilter(tab.key)}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <input
              type="search"
              className="design-managers-search"
              placeholder="보험사명 검색..."
              value={insurerQuery}
              onChange={(e) => setInsurerQuery(e.target.value)}
              aria-label="보험사명 검색"
            />

            <div className="design-managers-insurer-list">
              {filteredInsurers.length === 0 ? (
                <p style={{ margin: "12px 0", textAlign: "center", fontSize: 13, color: "#64748b" }}>
                  조건에 맞는 보험사가 없습니다.
                </p>
              ) : (
                filteredInsurers.map((ins) => {
                  const count = assignedByInsurer.get(ins.id)?.managers?.length || 0;
                  const active = ins.id === selectedInsurerId;
                  return (
                    <button
                      key={ins.id}
                      type="button"
                      className={`design-managers-insurer-btn${active ? " is-selected" : ""}`}
                      onClick={() => selectInsurer(ins.id)}
                    >
                      <span>
                        <span className="design-managers-insurer-name">{ins.name}</span>
                        <span className="design-managers-insurer-kind">
                          {KIND_LABELS[ins.kind] || ""}
                        </span>
                      </span>
                      {count > 0 && <span className="design-managers-count-pill">{count}명</span>}
                    </button>
                  );
                })
              )}
            </div>
          </aside>

          <section className="design-managers-card">
            <div className="design-managers-card-head">
              <div>
                <h2>
                  {selectedInsurer
                    ? `${selectedInsurer.name} 설계 매니저`
                    : "보험사를 선택해 주세요"}
                </h2>
                <p style={{ margin: "4px 0 0", fontSize: 12.5, color: "#64748b" }}>
                  카카오톡 친구 목록에 표시되는 정확한 대화명을 입력해야 보조개톡에서 자동 선택됩니다.
                </p>
              </div>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap" }}>
                <Button
                  size="small"
                  color="error"
                  variant="outlined"
                  aria-busy={Boolean(saving)} data-disabled-reason={!selectedInsurer ? '보험사를 선택해 주세요.' : '등록된 담당자가 없습니다.'}
                  disabled={saving || !selectedInsurer || draftManagers.length === 0}
                  onClick={handleClearInsurer}
                >
                  전체 비우기
                </Button>
                <Button
                  variant="contained"
                  size="small"
                  startIcon={<SaveRoundedIcon />}
                  aria-busy={Boolean(saving)} data-disabled-reason={!selectedInsurer ? '보험사를 선택해 주세요.' : '변경된 담당자 정보가 없습니다.'}
                  disabled={saving || !selectedInsurer || !dirty}
                  onClick={handleSaveLabels}
                  sx={{ bgcolor: "#03c75a", fontWeight: 800, "&:hover": { bgcolor: "#00a84b" } }}
                >
                  {saving ? "저장 중…" : "역할 저장"}
                </Button>
              </div>
            </div>

            <form className="design-managers-add-box" onSubmit={handleAddManager}>
              <div className="design-managers-role-pills">
                <span style={{ fontSize: 12.5, fontWeight: 800, color: "#334155" }}>역할 구분:</span>
                {ROLE_OPTIONS.map((role) => (
                  <button
                    key={role || "none"}
                    type="button"
                    className={`design-managers-role-btn${newRole === role ? " is-active" : ""}`}
                    onClick={() => setNewRole(role)}
                  >
                    {role || "역할 없음"}
                  </button>
                ))}
              </div>
              <div className="design-managers-add-row">
                <input data-guide-field="name"
                  type="text"
                  maxLength={100}
                  className="design-managers-input"
                  style={{ flex: "1 1 240px" }}
                  placeholder="매니저 카카오톡 대화명 입력 (예: 삼성화재 홍길동 매니저)"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  disabled={saving || !selectedInsurer}
                  aria-label="매니저 카카오톡 대화명"
                />
                <Button
                  type="submit"
                  variant="contained"
                  aria-busy={Boolean(saving)} data-disabled-reason={!selectedInsurer ? '보험사를 먼저 선택해 주세요.' : '담당자 이름을 입력해 주세요.'} data-focus-field={!selectedInsurer?null:'name'}
                  disabled={saving || !selectedInsurer || !newName.trim()}
                  sx={{ bgcolor: "#121314", fontWeight: 800, "&:hover": { bgcolor: "#334155" } }}
                >
                  + 매니저 추가
                </Button>
              </div>
            </form>

            {draftManagers.length === 0 ? (
              <div
                style={{
                  padding: "32px 16px",
                  textAlign: "center",
                  border: "1px dashed #cbd5e1",
                  borderRadius: 12,
                  color: "#64748b",
                  fontSize: 13.5,
                }}
              >
                아직 등록된 설계 매니저가 없습니다. 위 입력창이나 보조개톡 PC 앱에서 추가해 주세요.
              </div>
            ) : (
              <div className="design-managers-list">
                {draftManagers.map((entry, index) => (
                  <article key={entry.kakao_name} className="design-managers-row">
                    <div className="design-managers-row-main">
                      <span className="design-managers-row-index">{index + 1}</span>
                      <strong style={{ fontSize: 14, color: "#0f172a", overflowWrap: "anywhere" }}>
                        {entry.kakao_name}
                      </strong>
                    </div>
                    <div className="design-managers-row-controls">
                      <input
                        type="text"
                        maxLength={40}
                        className="design-managers-input"
                        style={{ width: 130, padding: "6px 10px", fontSize: 12.5 }}
                        value={entry.label || ""}
                        placeholder="역할(담당/대직자)"
                        aria-label={`${entry.kakao_name} 역할`}
                        onChange={(e) => handleLabelChange(index, e.target.value)}
                      />
                      <Button
                        size="small"
                        variant="outlined"
                        aria-busy={Boolean(saving)} data-disabled-reason="첫 번째 항목입니다."
                        disabled={saving || index === 0}
                        onClick={() => handleMoveManager(index, -1)}
                        aria-label={`${entry.kakao_name} 위로 이동`}
                        sx={{ minWidth: 32, p: 0.5 }}
                      >
                        <ArrowUpwardRoundedIcon fontSize="small" />
                      </Button>
                      <Button
                        size="small"
                        variant="outlined"
                        aria-busy={Boolean(saving)} data-disabled-reason="마지막 항목입니다."
                        disabled={saving || index === draftManagers.length - 1}
                        onClick={() => handleMoveManager(index, 1)}
                        aria-label={`${entry.kakao_name} 아래로 이동`}
                        sx={{ minWidth: 32, p: 0.5 }}
                      >
                        <ArrowDownwardRoundedIcon fontSize="small" />
                      </Button>
                      <Button
                        size="small"
                        color="error"
                        variant="outlined"
                        aria-busy={saving} disabled={saving}
                        onClick={() => handleDeleteManager(index)}
                        aria-label={`${entry.kakao_name} 삭제`}
                        sx={{ minWidth: 32, p: 0.5 }}
                      >
                        <DeleteOutlineRoundedIcon fontSize="small" />
                      </Button>
                    </div>
                  </article>
                ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
