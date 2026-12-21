/* eslint-disable react/prop-types */
import { useState } from "react";
import { CircularProgress } from "@mui/material";
import Icon from "./design/ClaimIcon";

function formatShortTime(value) {
  if (!value) return "—";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "—";
  const month = date.getMonth() + 1;
  const day = date.getDate();
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${month}/${day} ${hours}:${minutes}`;
}

function summarizeInsurers(names) {
  if (!Array.isArray(names) || !names.length) return "보험사 미선택";
  if (names.length === 1) return names[0];
  return `${names[0]} 외 ${names.length - 1}곳`;
}

export default function ClaimDraftsPanel({
  drafts = [],
  loading = false,
  busy = false,
  activeDraftId = null,
  onResume,
  onDelete,
  compact = false,
}) {
  const [expanded, setExpanded] = useState(false);

  if (loading && !drafts.length) {
    return (
      <div className="ns-card p-4 bg-white flex items-center gap-2 text-xs font-bold text-[#4e5968]">
        <CircularProgress size={16} />
        <span>임시저장 목록을 불러오는 중입니다…</span>
      </div>
    );
  }

  if (!drafts.length) {
    if (compact) return null;
    return (
      <div className="ns-card p-10 text-center space-y-2 bg-white">
        <h3 className="text-sm font-black text-[#121314]">
          임시저장된 청구서가 없습니다.
        </h3>
        <p className="text-xs text-[#8b95a1]">
          가상팩스 번호 발급 대기 등 작성을 중단해야 할 때 하단의 [임시저장] 버튼을
          누르면 입력 내용·서명·첨부서류를 안전하게 보관할 수 있습니다.
        </p>
      </div>
    );
  }

  const limit = compact && !expanded ? 3 : drafts.length;
  const visible = drafts.slice(0, limit);
  const hiddenCount = drafts.length - visible.length;

  return (
    <div
      className={`ns-card bg-white border border-amber-200 ${compact ? "p-4" : "p-5"} space-y-3`}
      role="region"
      aria-label="임시저장 청구서 목록"
    >
      <div className="flex items-center justify-between gap-2 flex-wrap">
        <div className="flex items-center gap-2 flex-wrap">
          <span className="w-7 h-7 rounded-xl bg-amber-100 text-[#92400e] flex items-center justify-center shrink-0">
            <Icon name="file-text" className="w-4 h-4" />
          </span>
          <div>
            <div className="flex items-center gap-2 flex-wrap">
              <span className="text-xs sm:text-sm font-black text-[#121314]">
                임시저장한 청구서
              </span>
              <span className="px-2 py-0.5 rounded-full bg-amber-100 text-[#92400e] text-[10.5px] font-black">
                {drafts.length}건
              </span>
            </div>
            {compact && (
              <p className="text-[11px] font-semibold text-[#8b95a1]">
                가상팩스 번호 발급 후 [이어서 작성]으로 입력 내용·서명·첨부서류를
                그대로 불러오세요.
              </p>
            )}
          </div>
        </div>
        {compact && drafts.length > 3 && (
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            className="px-2.5 py-1 rounded-lg bg-[#f4f6f8] text-[#4e5968] hover:text-[#121314] text-[11px] font-bold"
          >
            {expanded ? "접기" : `전체 ${drafts.length}건 보기 (+${hiddenCount})`}
          </button>
        )}
      </div>

      <div className="space-y-2">
        {visible.map((item) => {
          const isCurrent = activeDraftId != null && item.id === activeDraftId;
          const displayName = item.insured_name?.trim() || "미입력 고객";
          const stepLabel = `${Math.min(4, Math.max(1, Number(item.step || 0) + 1))}단계`;
          return (
            <div
              key={item.id}
              className={`p-3 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 ${
                isCurrent
                  ? "bg-primary-soft/60 border-primary"
                  : "bg-[#fcfdfe] border-[#e6eaee]"
              }`}
            >
              <div className="min-w-0 space-y-1">
                <div className="flex items-center gap-1.5 flex-wrap">
                  <span className="text-xs sm:text-sm font-black text-[#121314] truncate">
                    {displayName}
                  </span>
                  {item.claim_category === "PET" && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-50 text-[#92400e] border border-amber-200 text-[10.5px] font-black">
                      펫보험{item.pet_name ? ` · ${item.pet_name}` : ""}
                    </span>
                  )}
                  <span className="px-2 py-0.5 rounded-md bg-[#f4f6f8] text-[#4e5968] text-[10.5px] font-bold">
                    {summarizeInsurers(item.insurer_names)}
                  </span>
                  <span className="px-2 py-0.5 rounded-md bg-[#f4f6f8] text-[#4e5968] text-[10.5px] font-bold">
                    {stepLabel}
                  </span>
                  {item.has_virtual_fax_pending && (
                    <span className="px-2 py-0.5 rounded-md bg-amber-100 text-[#92400e] border border-amber-300 text-[10.5px] font-black">
                      가상팩스 대기
                    </span>
                  )}
                  {isCurrent && (
                    <span className="px-2 py-0.5 rounded-md bg-primary text-white text-[10.5px] font-black">
                      작성 중
                    </span>
                  )}
                </div>
                <div className="flex items-center gap-2 flex-wrap text-[11px] font-semibold text-[#8b95a1]">
                  <span>저장 {formatShortTime(item.updated_at)}</span>
                  {item.accident_date && <span>· 사고일 {item.accident_date}</span>}
                  {item.file_count > 0 && <span>· 첨부 {item.file_count}개</span>}
                </div>
              </div>

              <div className="flex items-center gap-1.5 shrink-0">
                <button
                  type="button"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={() => onResume?.(item.id)}
                  className="px-3 py-1.5 rounded-xl bg-primary-soft hover:bg-emerald-100 text-primary border border-emerald-200 text-xs font-black flex items-center gap-1"
                >
                  <span>이어서 작성</span>
                  <Icon name="arrow-right" className="w-3.5 h-3.5" />
                </button>
                <button
                  type="button"
                  disabled={busy}
                  aria-busy={busy}
                  onClick={() => onDelete?.(item)}
                  className="px-2.5 py-1.5 rounded-xl text-[#f04452] hover:bg-red-50 text-xs font-bold flex items-center gap-1"
                  aria-label={`${displayName} 임시저장 삭제`}
                >
                  <Icon name="trash-2" className="w-3.5 h-3.5" />
                  <span>삭제</span>
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
