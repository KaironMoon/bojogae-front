/* eslint-disable react/prop-types */
import { useEffect, useId, useState } from "react";
import { crmError, crmGet, crmPost } from "@/services/crm-service";
import { mergeCategoryOptions } from "./customer-category-utils";

export default function CustomerCategoryField({
  id,
  label = "고객 구분",
  value = "",
  onChange,
  categoriesData = null,
  onCategoriesUpdated,
  disabled = false,
}) {
  const generatedId = useId();
  const selectId = id || generatedId;
  const [localCategories, setLocalCategories] = useState(categoriesData);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (categoriesData) {
      setLocalCategories(categoriesData);
      return undefined;
    }
    let active = true;
    crmGet("/customer-categories")
      .then((res) => {
        if (active) setLocalCategories(res);
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [categoriesData]);

  const options = mergeCategoryOptions(localCategories, value);

  async function submitNewCategory() {
    const cleaned = draft.trim();
    if (!cleaned || busy || disabled) return;
    setBusy(true);
    setError("");
    try {
      const updated = await crmPost("/customer-categories", { name: cleaned });
      setLocalCategories(updated);
      onCategoriesUpdated?.(updated);
      onChange?.(cleaned);
      setDraft("");
      setAdding(false);
    } catch (e) {
      setError(crmError(e));
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className={`customer-ref-field${error ? " customer-ref-field-error" : ""}`}>
      <div className="customer-category-label-row">
        <label htmlFor={selectId}>{label}</label>
        {!disabled && (
          <button
            type="button"
            className="customer-category-inline-add-toggle"
            onClick={() => {
              setAdding((v) => !v);
              setError("");
            }}
          >
            {adding ? "취소" : "+ 구분 추가"}
          </button>
        )}
      </div>
      <select
        id={selectId}
        value={value ?? ""}
        disabled={disabled || busy}
        onChange={(e) => onChange?.(e.target.value)}
      >
        <option value="">미지정</option>
        {options.map((name) => (
          <option key={name} value={name}>
            {name}
          </option>
        ))}
      </select>
      {adding && !disabled && (
        <div className="customer-category-inline-add">
          <input data-guide-field="category"
            type="text"
            value={draft}
            maxLength={40}
            placeholder="새 구분명 입력 (예: VIP, 법인)"
            disabled={busy}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                e.preventDefault();
                submitNewCategory();
              }
            }}
          />
          <button
            type="button"
            className="customer-category-inline-save"
            aria-busy={Boolean(busy)} data-disabled-reason="분류 이름을 입력해 주세요." data-focus-field="category"
            disabled={busy || !draft.trim()}
            onClick={submitNewCategory}
          >
            {busy ? "추가 중…" : "추가"}
          </button>
        </div>
      )}
      {error && <p>{error}</p>}
    </div>
  );
}
