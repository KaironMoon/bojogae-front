/* eslint-disable react/prop-types */
import { Checkbox, FormControlLabel, TextField, Typography } from '@mui/material';

export default function PaymentContactFields({ customer, setCustomer, busy, saveContact, setSaveContact }) {
  return <>
    {[['fullName', '결제자 이름', 'text', 'name'], ['phoneNumber', '휴대폰 번호', 'tel', 'tel'], ['email', '이메일', 'email', 'email']].map(([key, label, type, autoComplete]) =>
      <TextField data-guide-field={key} className="payment-contact-field" key={key} label={label} type={type} autoComplete={autoComplete}
        value={customer[key]} onChange={event => setCustomer({ ...customer, [key]: event.target.value })}
        disabled={busy} fullWidth required />)}
    <FormControlLabel control={<Checkbox checked={saveContact} disabled={busy} onChange={event => setSaveContact(event.target.checked)} />}
      label="입력한 정보를 내정보에도 저장" />
    <Typography variant="body2" color="text.secondary">내정보에 저장하면 다음 결제부터 자동 입력됩니다. 변경한 이메일은 내정보에서 인증해 주세요.</Typography>
  </>;
}
