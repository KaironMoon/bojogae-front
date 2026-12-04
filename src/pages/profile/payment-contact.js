export function paymentContactFromProfile(profile) {
  return { fullName: profile.name || '', phoneNumber: profile.phone || '', email: profile.pending_email || profile.email || '' };
}

export function normalizedPaymentContact(customer) {
  const contact = {
    fullName: customer.fullName.trim(),
    phoneNumber: customer.phoneNumber.trim().replace(/-/g, ''),
    email: customer.email.trim(),
  };
  if (!contact.fullName || !/^0\d{8,10}$/.test(contact.phoneNumber) || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(contact.email)) return null;
  return contact;
}
