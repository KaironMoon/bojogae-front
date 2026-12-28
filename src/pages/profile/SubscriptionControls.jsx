/* eslint-disable react/prop-types */
import { Dialog, DialogTitle, MenuItem, TextField } from '@mui/material';
import { useId } from 'react';
import ProfileIcon from './design/ProfileIcon';

export function SubscriptionDialog({ open, title, busy, onClose, children, className = '' }) {
  const id = useId();
  return <Dialog slotProps={{ paper: { className: `profile-payment-modal ${className}` } }}
    open={open} onClose={busy ? undefined : onClose} fullWidth maxWidth="sm" aria-labelledby={id}>
    <DialogTitle id={`${id}-heading`} className="profile-payment-title">
      <span id={id}><ProfileIcon name="credit-card"/>{title}</span>
      <button type="button" aria-label="결제 팝업 닫기" aria-busy={busy} disabled={busy} onClick={onClose}><ProfileIcon name="x"/></button>
    </DialogTitle>
    {children}
  </Dialog>;
}

export function PlanOptions({ products, plan, current, busy, onChange }) {
  const name = useId();
  return <div className="profile-plan-options" role="radiogroup" aria-label="월간 구독권">
    {['BASIC', 'STANDARD', 'PRO'].filter(code => products[code]).map(code =>
      <label key={code} className={`profile-plan-option ${plan === code ? 'is-selected' : ''}`}>
        <input type="radio" name={name} value={code} checked={plan === code} disabled={busy} onChange={() => onChange(code)} />
        <span className="profile-plan-option-name">{products[code].name}</span>
        <span className="profile-plan-option-price">{products[code].amount.toLocaleString()}원<span>/월</span></span>
        {current && <span>월 {products[code].cockles.toLocaleString()}꼬막</span>}
        <span className="profile-plan-option-status">
          {current === code && '현재 구독 · '}{plan === code ? '선택한 요금제' : '요금제 선택'}
        </span>
      </label>)}
  </div>;
}

export function CardSelector({ cards, value, busy, onChange, allowNew, allowRegistration, newLabel = "새 카드 등록" }) {
  return <TextField data-guide-field="method" select fullWidth label="결제수단" value={value} disabled={busy} onChange={event => onChange(event.target.value)}>
    {cards.map(card => <MenuItem key={card.id} value={card.id}>
      {[card.alias || card.name || '등록 카드', card.number, (card.is_default ?? card.selected) && '기본 카드'].filter(Boolean).join(' · ')}
    </MenuItem>)}
    {allowRegistration && <MenuItem value="register">＋ 새 카드 등록 후 결제</MenuItem>}
    {allowNew && <MenuItem value="new">{newLabel}</MenuItem>}
  </TextField>;
}

export function CardAlias({ value, busy, onChange, label = '카드 별칭', className }) {
  return <TextField data-guide-field="alias" className={className} label={label} required value={value} onChange={event => onChange(event.target.value)}
    disabled={busy} fullWidth slotProps={{ htmlInput: { maxLength: 50 } }}
    helperText="예: 생활비 카드, 회사 카드 · 카드번호는 입력하지 마세요." />;
}
