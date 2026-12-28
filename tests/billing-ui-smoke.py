"""Subscription UI regression checks with synthetic API responses only.
Run with bojogae-backend/.venv/bin/python after Vite starts on 3307.
"""
import json
import os
from pathlib import Path
from playwright.sync_api import expect, sync_playwright

BASE = os.getenv('UI_BASE', 'http://127.0.0.1:3307')
PRODUCTS = {code: {'name': name + ' 월 구독', 'amount': amount, 'cockles': points}
            for code, name, amount, points in [('BASIC', '베이직', 19000, 300), ('STANDARD', '스탠다드', 29000, 500), ('PRO', '프로', 49000, 1000)]}
PRODUCTS['TOPUP'] = {'name': '꼬막 추가 충전 150개', 'amount': 9900, 'cockles': 150}
USER = {'id': 7, 'role': 'USER', 'status': 'ACTIVE', 'plan_code': 'STANDARD', 'email': 'test@example.test', 'display_name': '화면 테스트', 'group_id': None}
SUB = {'id': 'synthetic-sub', 'plan_code': 'STANDARD', 'current_plan_code': 'STANDARD', 'is_active': True, 'status': 'ACTIVE', 'period_end': '2099-11-02T03:00:00Z', 'cancel_at_period_end': False, 'next_plan_code': None}
BALANCE = {'free_points': 500, 'paid_points': 0, 'total_points': 500, 'expiring_points': 100, 'next_expiration': '2099-11-02T03:00:00Z'}
posts, errors = [], []
config_overrides = {}
cards = []
request_errors = {}
termination_jobs = []
card_result = dict(status="REGISTERED", method_id="added")

def handle(route):
    request = route.request
    path = request.url.split('/api/v1/', 1)[-1].split('?')[0]
    headers = {'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Credentials': 'true', 'Access-Control-Allow-Methods': 'GET,POST,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*'}
    body = {}
    if request.method == 'OPTIONS':
        route.fulfill(status=204, headers=headers)
        return
    if path in request_errors:
        route.fulfill(status=400, content_type='application/json', body=json.dumps({'detail': request_errors[path]}), headers=headers)
        return
    if request.method == 'POST':
        posts.append((path, request.post_data_json))
    if path == 'payments/orders/saved': body = {'status': 'PAID'}
    elif path in ('payments/methods/prepare', 'payments/subscriptions/prepare'):
        issue = 'register-topup' if 'methods' in path else 'register-subscription'
        body = dict(provider='MOBILPAY', issueId=issue, launchUrl=BASE+'/api/v1/payments/mobilpay/launch?issue='+issue)
    elif path == 'payments/mobilpay/registrations/register-topup/complete':
        body = card_result
    elif path == 'payments/mobilpay/registrations/register-subscription/complete':
        body = dict(status='PAID')
    elif path == 'payments/mobilpay/registrations/new-card/complete':
        body = {'status': 'REGISTERED', 'method_id': 'second'}
    elif path == 'payments/subscriptions/cancel':
        SUB.update(status='CANCELING', cancel_at_period_end=True)
        body = {'status': 'CANCELING'}
    elif path == 'payments/subscriptions/terminate':
        SUB.update(is_active=False, status='CANCELED', current_plan_code='FREE')
        USER.update(plan_code='FREE')
        termination_jobs.append(dict(id='refund', scope='SUBSCRIPTION', status='PENDING'))
        body = dict(status='CANCELED', refund_status='PENDING', amount=35600)
    elif path == 'payments/subscriptions/start':
        USER.update(plan_code='STANDARD')
        SUB.update(is_active=True, status='ACTIVE', current_plan_code='STANDARD')
        BALANCE.update(total_points=1150, low_balance=False)
        body = {'status': 'PAID'}
    elif path == 'payments/orders':
        body = dict(provider='MOBILPAY', paymentId='topup-test', issueId='topup-test', launchUrl=BASE+'/api/v1/payments/mobilpay/launch')
    elif path == 'payments/mobilpay/launch':
        message = dict(type='bojogae:mobilpay-return', issueId=request.url.partition('?issue=')[2] or 'topup-test')
        route.fulfill(content_type='text/html', body='<script>window.opener.postMessage('+json.dumps(message)+','+json.dumps(BASE)+')</script>')
        return
    elif path == 'payments/mobilpay/registrations/topup-test/complete':
        body = {'status': 'PAID'}
        BALANCE.update(total_points=650, paid_points=150)
    elif path in ('auth/connections', 'proposals/prompt-options', 'ga-companies'): body = []
    elif path == 'dashboard':
        body = dict(summary=BALANCE, latest_prompts=[], updated_prompts=[], popular_prompts=[],
                    personal_prompts=[], recent_reports=[], latest_posts=[], banners=[])
    elif path == 'auth/me': body = {**USER, 'total_points': BALANCE['total_points']}
    elif path == 'users/me/profile': body = {**USER, 'name': '테스트', 'nickname': '테스트', 'phone': '01012345678', 'affiliation': '테스트'}
    elif path == 'points/me': body = BALANCE
    elif path == 'points/me/ledger': body = {'items': [], 'wallet': BALANCE, 'balance': 650, 'total_pages': 1, 'page': 1, 'total': 0}
    elif path == 'web-push/configuration': body = {'enabled': False, 'vapid_public_key': ''}
    elif path == 'payments/config': body = {'enabled': True, 'eligible': True, 'products': PRODUCTS, 'policyVersion': '2026-10-03', 'billingTestMode': True, **config_overrides}
    elif path == 'payments/me': body = {'enabled': True, 'subscription': SUB, 'orders': [], 'termination_jobs': termination_jobs}
    elif path == 'payments/methods': body = {'cards': cards, 'can_register': True}
    elif path == 'payments/subscriptions/upgrade-quote': body = {'paymentId': 'synthetic-upgrade', 'amount': 5000, 'cockles': 100, 'expiresAt': SUB['period_end'], 'nextAmount': 49000}
    elif path == 'payments/subscriptions/termination-preview': body = dict(amount=35600, subscription_amount=29000, topup_cockles=100, topup_unit_price=66, topup_amount=6600, requires_review=False)
    elif path == 'payments/subscriptions/upgrade': body = {'status': 'PAID'}
    elif path == 'users/me/plan': body = {'plan_code': USER['plan_code'], 'current_period_start': '2099-10-02', 'current_period_end': '2099-11-02'}
    route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers=headers)

with sync_playwright() as p:
    browser = p.chromium.launch(headless=True, channel=os.environ.get("PLAYWRIGHT_CHANNEL"))
    context = browser.new_context(viewport={'width': 1280, 'height': 1000})
    def route_request(route):
        if '/api/v1/' in route.request.url:
            handle(route)
        elif route.request.url.startswith(BASE + '/'):
            route.continue_()
        else:
            route.abort()
    context.route('**/*', route_request)
    page = context.new_page()
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.set_default_timeout(9000)
    config_overrides.update(provider='MOBILPAY')
    page.goto(BASE + '/profile')
    panel = page.locator('#plan')
    topup = page.get_by_role('dialog', name='꼬막 추가 구매')
    alerts = []
    page.on('dialog', lambda d: (alerts.append(d.message), d.accept()))
    header = page.locator('.MuiToolbar-root')
    header_topup = header.locator('a[href="/profile?topup=1"]')
    header_balance = header.locator('a[href="/my-coins"]')
    expect(header_balance).to_contain_text('500꼬막')
    expect(header_topup).to_have_text('+ 추가결제')
    header_topup.click()
    submit = topup.get_by_role('button', name='9,900원 결제하기')
    submit.click()
    assert alerts and '1회 결제' in alerts[0]
    expect(topup.get_by_role('checkbox')).to_be_focused()
    assert not any(path == 'payments/orders' for path, _ in posts)
    topup.get_by_role('checkbox').check()
    submit.click()
    topup.get_by_text('150꼬막이 충전되었습니다.').wait_for()
    orders = [body for path,body in posts if path == 'payments/orders']
    assert len(orders) == 1 and orders[0]['accepted'] and orders[0]['idempotency_key']
    assert len([path for path,_ in posts if path.endswith('topup-test/complete')]) == 1
    topup.get_by_role('button', name='닫기', exact=True).click()
    expect(page.get_by_text('650 꼬막', exact=False).first).to_be_visible()
    expect(header_balance).to_contain_text('650꼬막')
    cards.extend([dict(id='other', alias='다른카드', status='ACTIVE'),
                  dict(id='default', alias='주카드', status='ACTIVE', is_default=True),
                  dict(id='disabled', alias='만료카드', status='ACTIVE', unavailable=True)])
    panel.get_by_role('link', name='150꼬막 추가 구매 · 9,900원').click()
    selector = topup.get_by_role('combobox')
    expect(selector).to_contain_text('주카드')
    topup.get_by_role('checkbox').check()
    selector.click()
    expect(page.get_by_role('option', name='새 카드로 1회 결제')).to_be_visible()
    expect(page.get_by_role('option', name='만료카드')).to_have_count(0)
    page.get_by_role('option', name='다른카드').click()
    expect(topup.get_by_role('checkbox')).not_to_be_checked()
    topup.get_by_role('checkbox').check()
    submit.click()
    topup.get_by_text('150꼬막이 충전되었습니다.').wait_for()
    saved = [body for path,body in posts if path == 'payments/orders/saved']
    assert len(saved) == 1 and saved[0]['method_id'] == 'other' and saved[0]['accepted']
    assert saved[0]['expected_amount'] == 9900 and saved[0]['expected_cockles'] == 150
    assert saved[0]['idempotency_key'] and not any(path.startswith('payments/methods') for path,_ in posts)
    topup.get_by_role('button', name='닫기', exact=True).click()
    panel.get_by_role('link', name='150꼬막 추가 구매 · 9,900원').click()
    selector.click()
    page.get_by_role('option', name='새 카드 등록 후 결제').click()
    topup.get_by_label('카드 별칭', exact=False).fill('추가 카드')
    topup.get_by_role('checkbox', name='카드 저장과 확인용', exact=False).check()
    topup.get_by_role('button', name='새 카드 등록 후 9,900원 결제하기').click()
    topup.get_by_text('150꼬막이 충전되었습니다.').wait_for()
    assert [body['method_id'] for path,body in posts if path == 'payments/orders/saved'] == ['other','added']
    assert [body['alias'] for path,body in posts if path == 'payments/methods/prepare'] == ['추가 카드']
    assert not any(path == 'payments/methods/select' for path,_ in posts)
    topup.get_by_role('button', name='닫기', exact=True).click()
    card_result = dict(status='VERIFICATION_PENDING')
    panel.get_by_role('link', name='150꼬막 추가 구매 · 9,900원').click()
    selector.click()
    page.get_by_role('option', name='새 카드 등록 후 결제').click()
    topup.get_by_label('카드 별칭', exact=False).fill('확인중 카드')
    topup.get_by_role('checkbox', name='카드 저장과 확인용', exact=False).check()
    topup.get_by_role('button', name='새 카드 등록 후 9,900원 결제하기').click()
    expect(topup.get_by_text('꼬막 결제는 요청되지 않았습니다.', exact=False)).to_be_visible()
    assert sum(path == 'payments/orders/saved' for path,_ in posts) == 2
    topup.get_by_role('button', name='닫기', exact=True).click()
    cards.clear()
    config_overrides.clear()
    panel.get_by_role('button', name='구독 관리', exact=True).click()
    panel = page.locator('#profile-plan-management')
    panel.get_by_role('link', name='150꼬막 추가 구매 · 9,900원').click()
    expect(topup.get_by_label('결제자 이름', exact=False)).to_have_value('테스트')
    topup.get_by_role('button', name='닫기', exact=True).click()
    page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
    dialog = page.locator('.profile-payment-modal')
    assert page.get_by_text('사용 가능 꼬막', exact=True).count() == 0
    assert page.get_by_text('7일 이내 만료 예정:', exact=False).count() == 0
    panel.get_by_role('button', name='요금제 변경', exact=True).click()
    assert '꼬막' not in dialog.inner_text()
    dialog.get_by_role('button', name='다음 결제부터 변경', exact=True).click()
    expect(dialog.get_by_role('checkbox')).to_be_focused()
    dialog.get_by_role('checkbox').check()
    dialog.get_by_role('button', name='다음 결제부터 변경', exact=True).click()
    dialog.wait_for(state='hidden')
    assert any(path == 'payments/subscriptions/change' and body['accepted'] for path, body in posts)
    panel.get_by_role('button', name='요금제 변경', exact=True).click()
    dialog.get_by_text('프로 월 구독', exact=True).click()
    dialog.get_by_text('지금 결제할 차액: 5,000원', exact=True).wait_for()
    assert '꼬막' not in dialog.inner_text()
    dialog.get_by_role('checkbox').check()
    dialog.get_by_role('button', name='5,000원 결제·즉시 변경', exact=True).click()
    dialog.wait_for(state='hidden')
    assert any(path == 'payments/subscriptions/upgrade' and body['payment_id'] == 'synthetic-upgrade' for path, body in posts)
    panel.get_by_role('button', name='구독 해지', exact=True).click()
    dialog.get_by_text('실제 환불액은 이용기간 종료 시점', exact=False).wait_for()
    dialog.get_by_label('즉시 구독 종료·환불 확인', exact=True).check()
    dialog.get_by_text('예상 구독료 환불액: 29,000원', exact=True).wait_for()
    assert '100개' in dialog.inner_text() and '6,600원' in dialog.inner_text()
    dialog.get_by_text('예상 총 환불액: 35,600원', exact=True).wait_for()
    dialog.get_by_role('button', name='닫기', exact=True).click()
    out = Path('/tmp/bojogae-billing-ui')
    out.mkdir(exist_ok=True)
    page.screenshot(path=str(out / 'desktop.png'), full_page=True)
    page.set_viewport_size({'width': 390, 'height': 844})
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.screenshot(path=str(out / 'mobile.png'), full_page=True)
    register = page.get_by_role('link', name='멤버십 등록하기', exact=True)
    extra = page.get_by_role('link', name='꼬막 추가결제', exact=True)
    for path in ['/home', '/home?view=dashboard', '/profile']:
        BALANCE.update(total_points=10, low_balance=False)
        page.goto(BASE + path, wait_until='networkidle')
        expect(extra).to_have_count(0)
        expect(header_topup).to_be_visible()
        expect(header_balance).to_contain_text('10꼬막')
        expect(register).to_have_count(0)
        BALANCE.update(total_points=9, low_balance=True)
        page.goto(BASE + path)
        expect(extra).to_be_visible()
        expect(header_balance).to_have_css('color', 'rgb(198, 40, 40)')
        expect(register).to_have_count(0)
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        extra.click()
        expect(submit).to_be_visible()
    BALANCE.update(total_points=650, low_balance=False)
    expect(submit).to_be_visible()
    page.goto(BASE + '/plans')
    page.get_by_role('link', name='꼬막 추가 구매', exact=True).click()
    topup.get_by_role('button', name='9,900원 결제하기').wait_for()
    expect(page.locator('.MuiDialog-container:visible')).to_have_css('opacity', '1')
    topup.screenshot(path=str(out / 'topup-mobile.png'))
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    topup.get_by_role('button', name='닫기', exact=True).click()
    header_balance.click()
    expect(page).to_have_url(BASE + '/my-coins')
    dialog = page.locator('.wallet-balance-modal')
    page.get_by_text('사용 가능 꼬막', exact=True).wait_for()
    expect(page.locator('#mainAvailableKkomakText')).to_contain_text('650')
    assert page.get_by_role('link', name='꼬막 충전', exact=True).count() == 0
    page.get_by_role('button', name='잔여 꼬막 상세', exact=True).click()
    expect(dialog.locator('#modalTotalAvailableText')).to_contain_text('650')
    dialog.get_by_role('button', name='닫기', exact=True).click()
    assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
    page.screenshot(path=str(out / 'mobile-coins.png'), full_page=True)
    # Ending renewal retains access. Immediate termination restores the header
    # before the refund finishes, but cannot initiate another payment.
    page.goto(BASE + '/profile#plan')
    cancel = page.locator('.profile-payment-modal')
    panel.get_by_role('button', name='구독 해지', exact=True).click()
    cancel.get_by_role('button', name='이용기간 종료 후 해지', exact=True).click()
    panel.get_by_text('자동 갱신을 해지했습니다.', exact=False).wait_for()
    expect(header_topup).to_have_count(1)
    panel.get_by_role('button', name='구독 해지', exact=True).click()
    cancel.get_by_label('즉시 구독 종료·환불 확인', exact=True).check()
    cancel.get_by_role('checkbox').check()
    cancel.get_by_role('button', name='즉시 종료·환불 확인', exact=True).click()
    notice = panel.get_by_text('처리가 완료되면 다시 구독할 수 있습니다.', exact=False)
    expect(notice).to_be_visible()
    checkout_link = header.get_by_text('요금제 · 결제', exact=True)
    expect(checkout_link).to_have_count(1)
    expect(header_topup).to_have_count(0)
    page.locator('.profile-dialog-shell header button[aria-label="닫기"]').click()
    checkout_link.click()
    expect(notice).to_be_visible()
    expect(panel.get_by_role('button', name='구독 시작', exact=True)).to_be_disabled()
    expect(cancel).to_have_count(0)
    termination_jobs[0]['status'] = 'COMPLETED'
    cancel.get_by_label('카드 별칭', exact=False).wait_for(timeout=12000)
    expect(notice).to_have_count(0)
    page.goto(BASE + '/profile?topup=1')
    topup.get_by_text('카드로 결제한 유료 구독', exact=False).wait_for()
    expect(submit).to_have_count(0)
    request_errors['payments/methods'] = 'termination_refund_pending'
    refund_notice = '이전 구독 종료·환불을 처리 중입니다. 완료 후 다시 구독할 수 있습니다.'
    page.goto(BASE + '/profile')
    page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
    panel.get_by_role('button', name='구독 시작', exact=True).click()
    panel.get_by_text(refund_notice, exact=True).wait_for()
    assert page.get_by_text('내정보를 불러오지 못했습니다. 다시 시도해 주세요.', exact=True).count() == 0
    assert page.locator('.profile-payment-modal').count() == 0
    page.goto(BASE + '/profile?signupPlan=STANDARD#plan')
    panel.get_by_text(refund_notice, exact=True).wait_for()
    assert page.locator('.profile-payment-modal').count() == 0
    assert not any(path in ('payments/subscriptions/start', 'payments/subscriptions/prepare', 'payments/subscriptions/activate') for path, _ in posts)
    page.screenshot(path=str(out / 'refund-review-notice.png'), full_page=True)
    request_errors.clear()
    page.goto(BASE + '/profile')
    page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
    panel.get_by_role('button', name='구독 시작', exact=True).click()
    page.locator('.profile-payment-modal').get_by_label('카드 별칭', exact=False).wait_for()
    page.locator('.profile-payment-modal').get_by_role('button', name='닫기', exact=True).click()
    USER.update(plan_code='FREE')
    for path in ['/home', '/home?view=dashboard', '/profile']:
        page.goto(BASE + path)
        expect(register).to_be_visible()
        expect(extra).to_have_count(0)
        register.click()
        page.locator('.profile-payment-modal').get_by_label('카드 별칭', exact=False).wait_for()
    config_overrides.update(provider='MOBILPAY')
    cards.extend([dict(id=key, name=name, status='ACTIVE', provider='MOBILPAY', is_default=key == 'first')
                  for key, name in [('first', '기본카드'), ('second', '신규카드')]])
    page.set_viewport_size({'width': 1280, 'height': 1000})
    checkout = page.get_by_role('dialog', name='결제 확인', exact=True)
    page.goto(BASE + '/home')
    page.locator('.MuiList-root').get_by_text('요금 정보', exact=True).first.click()
    expect(page).to_have_url(BASE + '/plans')
    expect(page.locator('.pricing-design')).to_be_visible()
    expect(checkout).to_have_count(0)
    page.locator('.MuiToolbar-root').get_by_role('link', name='요금제 · 결제', exact=True).click()
    expect(checkout.get_by_role('radio')).to_have_count(3)
    expect(checkout.get_by_role('combobox')).to_contain_text('기본카드')
    expect(checkout.get_by_role('checkbox')).not_to_be_checked()
    checkout.screenshot(path=str(out / 'direct-checkout.png'), animations='disabled')
    checkout.get_by_role('checkbox').check()
    checkout.get_by_role('combobox').click()
    page.get_by_role('option', name='새 카드 등록 후 결제').click()
    consent = checkout.get_by_role('checkbox', name='새 카드 저장', exact=False)
    expect(consent).not_to_be_checked()
    checkout.get_by_label('카드 별칭', exact=False).fill('정기결제 카드')
    consent.check()
    checkout.get_by_role('button', name='29,000원 결제하고 구독 시작하기').click()
    page.get_by_text('결제가 완료되어 월간 구독이 시작되었습니다.', exact=False).wait_for()
    assert [body['alias'] for path,body in posts if path == 'payments/subscriptions/prepare'] == ['정기결제 카드']
    assert not any(path == 'payments/subscriptions/start' for path,_ in posts)
    page.set_viewport_size({'width':390, 'height':844})
    for query in ['', '&plan=PRO']:
        page.goto(BASE + '/payment-methods?cardRegistrationReturn=1&mobilpayIssue=new-card' + query)
        page.get_by_role('heading', name='카드가 등록되었습니다').wait_for()
        assert page.evaluate('document.documentElement.scrollWidth <= window.innerWidth')
        page.screenshot(path=str(out / 'card-registered.png'))
        page.get_by_role('link', name='이어서 결제하기' if query else '요금제 선택하고 결제하기').click()
        expect(checkout.get_by_role('combobox')).to_contain_text('신규카드')
        expect(checkout.locator('input[type=radio]:checked')).to_have_value('PRO' if query else 'STANDARD')
        checkout.get_by_role('checkbox').check()
        checkout.get_by_text('베이직 월 구독', exact=True).click()
        expect(checkout.get_by_role('checkbox')).not_to_be_checked()
        expect(checkout.get_by_role('button', name='19,000원 결제하고 구독 시작하기')).to_be_visible()
        checkout.get_by_text('스탠다드 월 구독', exact=True).click()
        pay = checkout.get_by_role('button', name='29,000원 결제하고 구독 시작하기')
        pay.click()
        expect(checkout.get_by_role('checkbox')).to_be_focused()
        assert not any(path == 'payments/subscriptions/start' for path, _ in posts)
    checkout.get_by_role('checkbox').check()
    expect(checkout.locator('..')).to_have_css('opacity', '1')
    expect(pay).to_have_css('background-color', 'rgb(8, 121, 73)')
    checkout.screenshot(path=str(out / 'checkout.png'))
    pay.click()
    page.get_by_text('결제가 완료되어 월간 구독이 시작되었습니다.', exact=False).wait_for()
    expect(header_balance).to_contain_text('1,150꼬막')
    expect(header_topup).to_have_count(1)
    expect(header.get_by_text('요금제 · 결제')).to_have_count(0)
    starts = [body for path, body in posts if path == 'payments/subscriptions/start']
    assert len(starts) == 1 and starts[0]['method_id'] == 'second' and starts[0]['plan_code'] == 'STANDARD' and starts[0]['accepted']
    cards.clear()
    for role, group_id, reason in [('ADMIN', None, 'ADMIN_ACCOUNT'), ('USER', 3, 'GROUP_ACCOUNT')]:
        USER.update(role=role, group_id=group_id)
        config_overrides.update(eligible=False, ineligibleReason=reason)
        page.goto(BASE + '/plans')
        expect(page.get_by_text('150꼬막 추가 구매 · 9,900원')).to_be_visible()
        alerts.clear()
        page.get_by_role('button', name='꼬막 추가 구매', exact=True).click()
        assert len(alerts) == 1 and ('단체 회원' if group_id else '관리자 계정') in alerts[0]
        expect(topup).to_have_count(0)
        page.goto(BASE + '/profile')
        page.locator('#plan').get_by_text('월간 구독권', exact=True).wait_for()
        assert '꼬막' not in page.locator('#plan').inner_text()
    USER.update(role='USER', group_id=None)
    config_overrides.update(enabled=False, requestedEnabled=True)
    page.goto(BASE + '/profile')
    page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
    page.get_by_text('결제 연동 설정이 완료되지 않았습니다. 관리자에게 문의해 주세요.', exact=True).wait_for()
    assert sum(path == 'payments/orders' for path, _ in posts) == 1
    android = browser.new_context(viewport={'width':390, 'height':844}, user_agent='Mozilla/5.0 (Linux; Android 14; wv) AppleWebKit/537.36')
    android.route('**/*', route_request)
    app = android.new_page()
    config_overrides.update(enabled=True, eligible=True)
    BALANCE.update(total_points=9, low_balance=True)
    app_billing_requests = []
    app.on('request', lambda req: app_billing_requests.append(req.url) if '/api/v1/payments/' in req.url else None)
    for active in (False, True):
        USER.update(plan_code='STANDARD' if active else 'FREE')
        SUB.update(is_active=active, current_plan_code=USER['plan_code'], status='ACTIVE' if active else 'CANCELED')
        for path in ['/home', '/home?view=dashboard', '/profile?topup=1&choosePlan=STANDARD', '/profile?checkout=1#plan']:
            app.goto(BASE + path, wait_until='networkidle')
            if path == '/home':
                expect(app.get_by_text('계정 · 소식 · 지원')).to_be_visible()
            elif path.startswith('/profile'):
                expect(app.get_by_text('현재 보유 꼬막 (내꼬막)')).to_be_visible()
            else:
                expect(app.locator('#homeKkomakCount')).to_have_text('9')
            for label in ['+ 추가결제', '＋ 새 카드 등록 후 결제', '요금 정보', '결제 · 추천 · 계정', '꼬막 추가 구매', '멤버십 등록하기', '꼬막 추가결제', '요금제 · 결제', '구독 관리']:
                expect(app.get_by_text(label, exact=True)).to_have_count(0)
            expect(app.locator('a[href^="/plans"], a[href^="/payment-methods"], a[href*="topup=1"], .profile-payment-modal')).to_have_count(0)
    assert not app_billing_requests, app_billing_requests
    android.close()
    assert not errors, errors
    browser.close()
print('구독 변경·업그레이드·해지 안내, 추가 구매와 동의 검증, 내꼬막, 구독 시작·가입 후 자동 진입의 환불 검토 사유 표시 및 정상 복구 확인 통과 (모의 API)')
