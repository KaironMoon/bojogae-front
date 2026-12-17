import api from '@/services/api-caller';
import * as PortOne from '@portone/browser-sdk/v2';

export async function getPaymentConfig() { return (await api.get('/api/v1/payments/config')).data; }
export async function getTerminationPreview() { return (await api.get("/api/v1/payments/subscriptions/termination-preview")).data; }
export async function getAdminTerminationPreview(userId, paymentId) {
  const query = paymentId ? '?payment_id=' + encodeURIComponent(paymentId) : '';
  return (await api.get(`/api/v1/payments/admin/users/${userId}/termination-preview` + query)).data;
}
export function topupRefundNotice(quote) {
  if (!quote?.topup_cockles) return '';
  return `남은 추가 충전 꼬막 ${quote.topup_cockles.toLocaleString('ko-KR')}개도 함께 자동 환불됩니다. 개당 ${quote.topup_unit_price}원 기준 예상 환불액은 ${quote.topup_amount.toLocaleString('ko-KR')}원입니다. 이미 환불한 금액은 결제 건별 한도에서 제외됩니다.`;
}
const manualCancellationPath = '/api/v1/payments/subscription/manual-cancellation';
export async function getManualCancellation() { return (await api.get(manualCancellationPath)).data; }
export async function endManualSubscription(body) { return (await api.post(manualCancellationPath, body)).data; }
const manualConversionPath = '/api/v1/payments/subscription/manual-conversion';
export async function getManualConversion() { return (await api.get(manualConversionPath)).data; }
export async function cancelManualConversion(conversionId) { return (await api.delete(manualConversionPath, { conversion_id: conversionId })).data; }
export function usableCards(cards, provider = 'PORTONE') {
  return cards.filter(card => card.status === 'ACTIVE' && !card.unavailable && (!card.provider || card.provider === provider));
}
export async function getPaymentMethods() { return (await api.get('/api/v1/payments/methods')).data; }
export async function getPayments() { return (await api.get('/api/v1/payments/me')).data; }
export async function paymentPost(path, body = {}) { return (await api.post(`/api/v1/payments/${path}`, body, { timeout:180000 })).data; }
export function createPaymentPopup(provider) {
  if (provider !== 'MOBILPAY') return null;
  const left = Math.round(window.screenX + (window.outerWidth - 480) / 2);
  const top = Math.max(0, Math.round(window.screenY + (window.outerHeight - 620) / 2));
  const popup = window.open('about:blank', '_blank', `popup=yes,width=480,height=620,left=${left},top=${top},resizable=yes,scrollbars=yes`);
  if (!popup) throw new Error('팝업 차단을 해제한 후 다시 시도해 주세요.');
  popup.document.title = '보조개 카드 인증';
  popup.document.body.textContent = '결제창을 준비하고 있습니다…';
  return popup;
}
function launchMobilpay(request, popup) {
  const target = new URL(request.launchUrl, window.location.origin);
  const apiOrigin = new URL(api.baseUrl || window.location.origin, window.location.origin).origin;
  if (![window.location.origin, apiOrigin].includes(target.origin) || target.pathname !== '/api/v1/payments/mobilpay/launch') throw new Error('결제 연결 주소를 확인할 수 없습니다.');
  if (!popup || popup.closed) throw new Error('결제창이 닫혔습니다. 다시 시도해 주세요.');
  return new Promise((resolve, reject) => {
    let timer;
    const cleanup = () => { window.removeEventListener('message', receive); window.clearInterval(timer); };
    const receive = (event) => {
      if (event.origin !== target.origin || event.source !== popup || event.data?.type !== 'bojogae:mobilpay-return' || event.data.issueId !== request.issueId) return;
      cleanup();
      popup.close();
      resolve(event.data.code ? { code:event.data.code, message:event.data.message || '카드 인증 결과를 확인하지 못했습니다.' } : event.data.canceled ? { code:'CHECKOUT_CANCELED', message:'카드 인증이 취소되었습니다.' } : { mobilpayIssue:request.issueId });
    };
    window.addEventListener('message', receive);
    timer = window.setInterval(() => {
      if (popup.closed) { cleanup(); reject(new Error('카드 인증 창이 닫혔습니다.')); }
    }, 1000);
    popup.location.replace(target.href);
    popup.focus();
  });
}
export async function completeMobilpayRegistration(issue) {
  if (!/^[a-zA-Z0-9_-]{4,40}$/.test(issue || '')) throw new Error('카드 등록 결과를 확인할 수 없습니다.');
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const result = await paymentPost(`mobilpay/registrations/${encodeURIComponent(issue)}/complete`);
    if (result.status !== 'REGISTRATION_PENDING') return result;
    await new Promise((resolve) => window.setTimeout(resolve, 2000));
  }
  throw new Error('카드 인증 결과를 확인 중입니다. 새로 결제하지 말고 잠시 후 이 화면을 새로고침해 주세요.');
}
export async function openPayment(order, customer, popup) {
  if (order.provider === 'MOBILPAY') return launchMobilpay(order, popup);
  return PortOne.requestPayment({ ...order, customer, redirectUrl: `${window.location.origin}/profile?paymentReturn=1` });
}
export async function openBillingKey(request, customer, returnPath = '/profile?billingReturn=1', popup) {
  if (request.provider === 'MOBILPAY') return launchMobilpay(request, popup);
  return PortOne.requestIssueBillingKey({ ...request, customer, redirectUrl: `${window.location.origin}${returnPath}` });
}
export function paymentError(error) {
  if (['ECONNABORTED','ERR_NETWORK'].includes(error.code)) return '결제 상태를 확인 중입니다. 다시 결제하지 말고 결제 내역 확인을 눌러 주세요.';
  const code = error.response?.data?.detail;
  if (Array.isArray(code) && code.some((item) => item.loc?.includes('alias'))) return '카드 별칭을 1~50자로 입력해 주세요. 카드번호는 별칭에 입력할 수 없습니다.';
  return ({
    topup_product_changed: '구매 금액이나 수량이 변경됐습니다. 창을 닫고 다시 확인해 주세요.',
    topup_checkout_expired: '결제창 유효기간이 만료됐습니다. 추가 구매를 다시 시작해 주세요.',
    idempotency_conflict: '이미 처리된 요청입니다. 결제 내역을 확인해 주세요.',
    payment_notification_url_required:'결제 결과를 수신할 주소가 설정되지 않았습니다.', invalid_card_alias:'카드 별칭을 1~50자로 입력해 주세요. 카드번호는 별칭에 입력할 수 없습니다.', card_verification_pending:'카드 등록 확인 결제의 승인·취소를 처리 중입니다. 결제수단 관리에서 확인해 주세요.', card_verification_consent_required:'1,000원 승인·취소 동의가 필요합니다. 카드 등록을 새로 시작해 주세요.', payment_method_not_found:'등록된 카드를 찾을 수 없습니다. 카드 목록을 새로고침해 주세요.', payment_method_in_use:'이 카드에 연결된 구독이나 결제 예약이 있어 삭제할 수 없습니다.', payment_method_pending:'결제수단 변경 결과를 확인 중입니다. 결제수단 관리에서 확인해 주세요.', payment_method_changed:'결제수단이 변경됐습니다. 다시 등록해 주세요.', billing_issue_expired:'카드 등록 시간이 만료됐습니다. 다시 등록해 주세요.', invalid_billing_key:'등록된 카드 정보를 확인할 수 없습니다. 다시 등록해 주세요.', payments_not_configured: '결제 서비스를 준비 중입니다.', portone_unavailable: '결제 상태를 확인 중입니다. 다시 결제하지 말고 결제 내역 확인을 눌러 주세요.',
    portone_request_rejected:'결제 요청이 거절되었습니다. 결제 내역을 확인하거나 고객센터로 문의해 주세요.', billing_customer_missing:'등록된 결제자 정보가 부족합니다. 고객센터로 문의해 주세요.',
    subscription_retry_unavailable:'현재 상태에서는 등록된 카드로 재결제할 수 없습니다. 내역을 확인하거나 새 카드를 등록해 주세요.', billing_registration_required:'등록된 카드를 사용할 수 없습니다. 고객센터로 문의해 주세요.',
    active_subscription_required: '유료 구독 이용기간 중에 추가 충전할 수 있습니다.', subscription_already_exists: '구독이 이미 있습니다. 다음 결제부터 요금제를 변경해 주세요.',
    manual_subscription_active: '수동 구독이 적용되어 있습니다. 내 정보의 구독 관리에서 자동결제로 전환할 수 있습니다.',
    manual_termination_scheduled: '수동 구독 해지가 예약되어 있습니다. 구독 관리에서 종료일을 확인해 주세요.',
    manual_cancellation_schema_required: '수동 구독 해지 서비스를 준비 중입니다. 잠시 후 다시 확인해 주세요.',
    manual_cancellation_unavailable: '현재 구독 상태에서는 수동 구독 해지를 신청할 수 없습니다. 구독 상태를 다시 확인해 주세요.',
    manual_cancellation_quote_changed: '입금 내역이나 잔여 월 꼬막이 달라졌습니다. 해지 조건을 다시 확인하고 동의해 주세요.',
    manual_subscription_usage_pending: '처리 중인 꼬막 사용 내역이 있습니다. 완료 후 즉시 종료할 수 있습니다.',
    manual_conversion_pending: '자동결제 전환을 처리 중입니다. 구독 관리에서 전환 상태를 확인해 주세요.',
    manual_conversion_schema_required: '자동결제 전환 서비스를 준비 중입니다. 잠시 후 다시 확인해 주세요.',
    manual_conversion_quote_changed: '입금 내역 또는 구독 정보가 변경됐습니다. 구독 상태를 다시 확인하고 새 결제 일정에 동의해 주세요.',
    manual_conversion_unavailable: '현재 구독 상태에서는 전환을 신청할 수 없습니다. 구독 상태를 다시 확인해 주세요.',
    subscription_not_available: '현재 구독 상태에서는 변경할 수 없습니다.', schedule_change_too_late: '다음 결제까지 1시간 미만 남았습니다. 고객센터로 문의해 주세요.',
    termination_refund_pending:'이전 구독 종료·환불을 처리 중입니다. 완료 후 다시 구독할 수 있습니다.',
    refund_review_not_found:'환불 검토 작업을 찾을 수 없습니다.', refund_review_unresolved:'예약 취소·환불·결제 상태 확인이 아직 완료되지 않았거나 검토 대상이 아닙니다.', invalid_refund:'환불 금액과 결제 내역을 다시 확인해 주세요.',
    refund_amount_changed: '사용 내역이 변경되어 환불 금액이 달라졌습니다. 다시 확인해 주세요.', payment_pending_review:'결제 상태를 확인 중입니다. 결제 내역을 확인해 주세요.', support_refund_required: '고객센터에서 환불을 검토합니다.', refund_pending_review: '환불 처리 중입니다. 고객센터에서 진행 상태를 확인해 주세요.', nothing_to_refund: '환불 가능한 미사용 꼬막이 없습니다.',
    upgrade_quote_expired:'견적이 만료됐거나 구독 상태가 변경됐습니다. 창을 닫고 다시 요금제를 선택해 주세요.', upgrade_confirmation_required:'업그레이드 차액을 확인하고 즉시 변경을 진행해 주세요.',
    consent_version_changed: '약관이 변경되었습니다. 새로고침 후 확인해 주세요.', payment_verification_failed: '결제 정보 확인이 필요합니다. 고객센터로 문의해 주세요.', payment_account_unavailable: '개인 활성 계정에서 결제할 수 있습니다.',
  })[code] || error.message || '결제를 처리하지 못했습니다.';
}
