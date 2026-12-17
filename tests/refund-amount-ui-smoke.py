"""Check the admin refund dialog using synthetic API responses only."""
import os
from playwright.sync_api import expect, sync_playwright

base = os.getenv('BOJOGAE_UI_BASE', 'http://127.0.0.1:3307')
orders = [dict(id='full', order_name='미환불 주문', amount=9900, refunded_amount=0,
               status='PAID', cancellable_amount=9900),
          dict(id='partial', order_name='부분 환불 주문', amount=9900, refunded_amount=1200,
               status='PAID', cancellable_amount=8700)]
posts = []


def handle(route):
    request = route.request
    path = request.url.split('/api/v1/', 1)[1].split('?')[0]
    if request.method == 'POST':
        posts.append((path, request.post_data_json))
    if path == 'auth/me':
        body = dict(id=2, role='ADMIN', status='ACTIVE', admin_permissions=['billing_management'],
                    display_name='테스트', email='test@example.test')
    elif path == 'payments/admin/users/7':
        body = dict(enabled=True, orders=orders)
    elif path.endswith('/termination-preview'):
        body = dict(ends_subscription=True, topup_amount=6600, topup_cockles=100, topup_unit_price=66,
                    amount=16500, requires_review=False)
    elif path.endswith('/refund'):
        body = dict(status='PENDING_VERIFICATION')
    else:
        body = dict(items=[], total=0, page=1, total_pages=0)
    route.fulfill(json=body, headers={'Access-Control-Allow-Origin':base,
        'Access-Control-Allow-Credentials':'true', 'Access-Control-Allow-Headers':'content-type'})


with sync_playwright() as p:
    browser = p.chromium.launch(channel=os.getenv('PLAYWRIGHT_CHANNEL'))
    page = browser.new_page()
    page.set_default_timeout(9000)
    page.route('**/api/v1/**', handle)
    page.on('dialog', lambda d: d.accept())
    page.goto(base + '/admin/payment-support')
    page.get_by_role('tab', name='고객 결제 직접 조회').click()
    panel = page.locator('#payment-support')
    panel.get_by_label('사용자 ID (탈퇴 회원 포함)').fill('7')
    panel.get_by_role('button', name='결제 내역 조회').click()
    dialog = page.get_by_role('dialog', name='결제 취소·환불')
    amount = dialog.get_by_label('취소 금액 (원)')
    for order in orders:
        row = panel.get_by_role('row').filter(has_text=order['order_name'])
        row.get_by_role('button', name='환불 처리').click()
        expect(amount).to_have_value(str(order['cancellable_amount']))
        amount.fill('500')
        dialog.get_by_role('button', name='닫기').click()
        expect(dialog).to_be_hidden()
    assert not posts
    row.get_by_role('button', name='환불 처리').click()
    expect(amount).to_have_value('8700')
    dialog.get_by_label('취소 사유').fill('모의 환불')
    submit = dialog.get_by_role('button', name='결제 취소 요청')
    expect(dialog.get_by_text('남은 추가 충전 꼬막', exact=False)).to_contain_text('6,600원')
    amount.fill('8701')
    expect(submit).to_be_disabled()
    amount.fill('500')
    submit.click()
    expect(dialog).to_be_hidden()
    assert len(posts) == 1 and posts[0][0].endswith('/orders/partial/refund')
    assert posts[0][1]['expected_amount'] == 500
    browser.close()
