/* eslint-disable react/prop-types */
import { useId } from "react";
import { Box, Dialog, useMediaQuery } from "@mui/material";
import { useTheme } from "@mui/material/styles";
import ErrorNoticeDialog from "@/components/ErrorNoticeDialog";
import MobileCollapsibleInfo from "@/components/MobileCollapsibleInfo";
import Icon from "./ContractDesignIcon";
import "./crm-customers.css";
import "./customer-popup-reference.css";

// Native markup mirrors docs/design_improve/내고객 개편안.html.
// Business values and handlers are supplied by the existing CRM forms.
export function CustomerField({ id, label, labelAside, inputAside, value, onChange, options, type = "text", helperText, error, required, disabled, multiline, minRows = 3, inputProps = {}, InputLabelProps: _labelProps, SelectProps: _selectProps, ...props }) {
  void _labelProps; void _selectProps;
  const generated = useId();
  const fieldId = id || generated;
  const common = { ...props, ...inputProps, id: fieldId, value: value ?? "", required, disabled, onChange: e => onChange?.(e.target.value), "aria-invalid": error || undefined, "aria-describedby": helperText ? `${fieldId}-helper-text` : undefined };
  return <div className={`customer-ref-field${error ? " customer-ref-field-error" : ""}`}>
    {label && <label htmlFor={fieldId}>{label}{required && <span> *</span>}{labelAside && <span className="customer-ref-label-aside">{labelAside}</span>}</label>}
    {options ? <select {...common}>{Object.entries(options).map(([key, text]) => <option key={key} value={key}>{text}</option>)}</select>
      : multiline ? <textarea {...common} rows={minRows} /> : <input {...common} type={type} />}
    {inputAside && <span className="customer-ref-input-aside">{inputAside}</span>}
    {helperText && <p id={`${fieldId}-helper-text`}>{helperText}</p>}
  </div>;
}

export function CustomerWorkspace({ title, description, badges, actions, collapseActionsOnMobile = false, children }) {
  const theme = useTheme();
  const isMobile = useMediaQuery(theme.breakpoints.down("md"));
  const showMobileActionsInDetail = Boolean(isMobile && collapseActionsOnMobile && actions);
  const hasHeadingContent = Boolean(!isMobile || badges || description);
  const hasMobileDetail = Boolean(badges || description || showMobileActionsInDetail);
  return <div className="customer-ref-workspace">
    <MobileCollapsibleInfo title={title} badge="CRM">
      {(!isMobile || hasMobileDetail) && (
        <header className={`customer-ref-header ns-card${isMobile ? " customer-ref-header--mobile-detail" : ""}`}>
          {hasHeadingContent && (
            <div>
              {badges}
              <div className="customer-ref-heading">
                {!isMobile && <h1>{title}</h1>}
                {description && <p>{description}</p>}
              </div>
            </div>
          )}
          {!isMobile && actions && <div className="customer-ref-header-actions">{actions}</div>}
          {showMobileActionsInDetail && (
            <div className={`customer-ref-mobile-actions customer-ref-mobile-actions--collapsed${hasHeadingContent ? " has-heading" : ""}`}>
              {actions}
            </div>
          )}
        </header>
      )}
    </MobileCollapsibleInfo>
    {isMobile && !collapseActionsOnMobile && actions && (
      <Box className="customer-ref-mobile-actions" sx={{ display: "flex", gap: 1, flexWrap: "wrap", mb: 1.5 }}>
        {actions}
      </Box>
    )}
    {children}
  </div>;
}

export function CustomerModal({ open, title, titleId, description, onClose, onSubmit, busy, error, onClearError, footer, children }) {
  return <>
    <Dialog open={open} onClose={busy ? undefined : onClose} aria-labelledby={titleId} fullWidth maxWidth={false} slotProps={{ paper: { className: "crm-customer-dialog customer-ref-register" } }}>
      <form onSubmit={event => { event.preventDefault(); if (!busy) onSubmit?.(); }}>
        <header className="customer-ref-modal-header">
          <span className="customer-ref-modal-icon"><Icon name="user_plus" /></span>
          <div className="customer-ref-modal-heading"><div><h2 id={titleId}>{title}</h2>{!description && <span className={title === "고객 등록" ? "customer-ref-ai-badge" : undefined}>{title === "고객 등록" ? "✨ AI 텍스트·이미지 자동 파싱 탑재" : "생년월일·성별 → 주민번호 7자리 자동완성"}</span>}</div><p>{description ?? (title === "고객 등록" ? "상단 AI 입력창에 제공받은 고객 DB 텍스트를 붙여넣거나 이미지를 첨부하면 고객정보가 자동 입력됩니다." : "카톡대화명과 주소를 입력하면 보조개톡 및 주변 고객 지도와 연동됩니다.")}</p></div>
          <button className="customer-ref-close" type="button" aria-busy={busy} disabled={busy} onClick={onClose} aria-label="닫기"><Icon name="close" /></button>
        </header>
        <div className="customer-ref-modal-body">{children}</div>
        <footer className="customer-ref-modal-footer">{footer ?? <><span>💡 등록 후에도 고객 상세 화면에서 언제든 수정할 수 있습니다.</span><button type="button" aria-busy={busy} disabled={busy} onClick={onClose}>취소</button><button type="submit" className="customer-ref-primary" aria-busy={busy} disabled={busy}>{busy ? "저장 중…" : "저장"}</button></>}</footer>
      </form>
    </Dialog>
    <ErrorNoticeDialog message={error} onClose={onClearError} />
  </>;
}

// Header structure from the group/import/batch dialogs in the HTML reference.
export function CustomerPopupHeader({ id, title, icon, description, onClose, busy, badge = false }) {
  return <header className="customer-popup-header"><div><span className={badge ? "customer-popup-header-badge" : "customer-popup-header-icon"}><Icon name={icon} /></span><div><h2 id={id}>{title}</h2>{description && <p>{description}</p>}</div></div><button type="button" aria-label={`${title} 닫기`} aria-busy={busy} disabled={busy} onClick={onClose}><Icon name="close" /></button></header>;
}
