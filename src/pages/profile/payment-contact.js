export function paymentContactFromProfile(profile) {
  return { fullName: profile.name || '', phoneNumber: profile.phone || '', email: profile.pending_email || profile.email || '' };
}

function normalize(customer) {
  return {
    fullName: customer.fullName.trim(),
    phoneNumber: customer.phoneNumber.trim().replace(/-/g, ''),
    email: customer.email.trim(),
  };
}

function contactIssue(contact) {
  if (!contact.fullName) return { field: 'fullName', message: '결제자 이름을 입력해 주세요.' };
  if (!/^0\d{8,10}$/.test(contact.phoneNumber)) return { field: 'phoneNumber', message: '휴대폰 번호를 확인해 주세요.' };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return { field: 'email', message: '결제자 이메일 주소를 확인해 주세요.' };
  return null;
}

export function normalizedPaymentContact(customer) {
  const contact = normalize(customer);
  return contactIssue(contact) ? null : contact;
}

export function paymentIssue({ selectCard, alias, customer, consent }) {
  if (selectCard) return { field: 'method', message: '결제에 사용할 카드를 선택해 주세요.' };
  if (alias !== undefined) {
    if (!alias.trim()) return { field: 'alias', message: '카드 별칭을 입력해 주세요.' };
    if (/[0-9](?:[ -]?[0-9]){12,18}/.test(alias)) return { field: 'alias', message: '카드 별칭에는 카드번호를 입력하지 마세요.' };
  }
  const issue = customer && contactIssue(normalize(customer));
  if (issue) return issue;
  if (consent) return { field: 'consent', message: consent === true ? '이용약관과 자동결제 동의 항목에 체크해 주세요.' : consent };
  return null;
}
