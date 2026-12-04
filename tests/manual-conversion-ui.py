"""Exercise card selection, consent, reservation cancellation, and status-only recovery with synthetic APIs."""
import json
import os
from urllib.parse import parse_qs, urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('UI_BASE', 'http://localhost:3301')
PATH = 'payments/subscription/manual-conversion'
USER = dict(id=7, role='USER', status='ACTIVE', plan_code='BASIC', email='ui@example.test', name='테스트 회원', phone='010-1234-5678', display_name='UI', group_id=None)
PLAN = dict(plan_code='BASIC', is_manual_subscription=True, monthly_points=300,
            current_period_end='2030-01-01T00:00:00Z')
CARD = dict(id='card-synthetic', alias='월 구독 카드', name='등록 카드', number='****1234')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get('PLAYWRIGHT_CHANNEL'), headless=True)
    for width in (390, 1280):
        context = browser.new_context(viewport=dict(width=width, height=950), service_workers='block')
        quote = dict(status='AVAILABLE', methods=[], amount=19000, first_charge_at='2030-01-01T00:00:00Z',
                     charge_now=False, first_period_end='2030-02-01T00:00:00Z', plan_code='BASIC', quote_id='synthetic-quote')
        writes = []
        errors = []
        stale = []
        cancel_auth = []
        registered_card = 'pm-new-card'
        saved_contacts = []

        def route_api(route):
            request = route.request
            if '/api/v1/' not in request.url:
                if request.url.startswith(BASE + '/'):
                    route.continue_()
                else:
                    route.abort()
                return
            url = urlsplit(request.url)
            path = url.path.partition('/api/v1/')[2]
            headers = {'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Credentials': 'true',
                       'Access-Control-Allow-Methods': 'GET,POST,PATCH,DELETE,OPTIONS', 'Access-Control-Allow-Headers': '*'}
            if request.method == 'OPTIONS':
                route.fulfill(status=204, headers=headers)
                return
            body = {
                'auth/me': USER, 'users/me/profile': USER, 'users/me/plan': PLAN, 'auth/connections': [],
                'payments/config': dict(provider='MOBILPAY', enabled=True, eligible=True, policyVersion='policy', products={}),
                'payments/me': dict(orders=[]), 'payments/methods': dict(cards=[]), 'points/me': dict(total_points=0),
            }.get(path, {})
            if path.startswith('payments/') and request.method in ('POST', 'DELETE'):
                writes.append((path, request.method))
            if path == 'users/me/profile/payment-contact' and request.method == 'PATCH':
                saved_contacts.append(request.post_data_json)
                body = {**USER, **request.post_data_json}
            if path == 'payments/methods/prepare':
                assert request.post_data_json['alias'] == '새 카드'
                body = dict(provider='MOBILPAY', issueId='synthetic-new', launchUrl=url.scheme + '://' + url.netloc + '/api/v1/payments/mobilpay/launch')
            if path == 'payments/mobilpay/launch':
                message = dict(type='bojogae:mobilpay-return', issueId='synthetic-new', canceled=bool(cancel_auth))
                route.fulfill(content_type='text/html', body='<script>window.opener.postMessage(' + json.dumps(message) + ',' + json.dumps(BASE) + ')</script>')
                return
            if path == 'payments/mobilpay/registrations/synthetic-new/complete':
                body = dict(status='REGISTERED', method_id=registered_card)
            if path == PATH:
                if request.method == 'POST':
                    data = request.post_data_json
                    assert data['method_id'] == (CARD['id'] if quote['methods'] else registered_card) and data['quote_id'] == quote['quote_id']
                    assert data['accepted'] and data['consent_version'] == 'policy' and data['idempotency_key']
                    if stale:
                        stale.pop()
                        quote['quote_id'] = 'updated-quote'
                        route.fulfill(status=409, headers=headers, content_type='application/json',
                                      body=json.dumps({'detail': 'manual_conversion_quote_changed'}))
                        return
                    quote.update(status='PENDING' if quote['charge_now'] else 'SCHEDULED', conversion_id=9,
                                 can_cancel=not quote['charge_now'])
                elif request.method == 'DELETE':
                    assert parse_qs(url.query) == {'conversion_id': ['9']}
                    quote.update(status='AVAILABLE', can_cancel=False, conversion_id=None, charge_now=True)
                body = quote
            route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers=headers)

        context.route('**/*', route_api)
        page = context.new_page()
        page.on('pageerror', lambda error: errors.append(str(error)))

        def open_management():
            page.goto(BASE + '/profile')
            page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
            return page.get_by_role('dialog')

        dialog = open_management()
        for cancel in (True, False):
            if cancel:
                cancel_auth.append(True)
            else:
                cancel_auth.clear()
                dialog = open_management()
            alias = dialog.get_by_label('새 카드 별칭')
            field = dialog.locator('.profile-conversion-alias')
            def check_field_layout():
                outline = field.locator('.MuiOutlinedInput-root').bounding_box()
                label = field.locator('label').bounding_box()
                helper = field.locator('.MuiFormHelperText-root').bounding_box()
                assert outline['height'] >= 48
                assert label['y'] + label['height'] <= outline['y'] + outline['height'] <= helper['y']
            check_field_layout()
            expect(dialog.get_by_label('결제자 이름')).to_have_value(USER['name'])
            expect(dialog.get_by_label('휴대폰 번호')).to_have_value(USER['phone'])
            expect(dialog.get_by_label('이메일', exact=False).first).to_have_value(USER['email'])
            alias.fill('새 카드')
            check_field_layout()
            dialog.get_by_role('checkbox', name='자동결제에 동의합니다', exact=False).check()
            phone = dialog.get_by_label('휴대폰 번호')
            phone.fill('123')
            expect(dialog.get_by_role('button', name='카드 등록하고 자동결제로 전환')).to_be_disabled()
            phone.fill(USER['phone'])
            if not cancel:
                dialog.get_by_role('checkbox', name='입력한 정보를 내정보에도 저장').check()
            dialog.get_by_role('button', name='카드 등록하고 자동결제로 전환').click()
            if cancel:
                expect(dialog.get_by_text('카드 인증이 취소되었습니다.', exact=True)).to_be_visible()
                assert writes == [('payments/methods/prepare', 'POST')]
            else:
                expect(dialog.get_by_role('button', name='전환 예약 취소')).to_be_visible()
                assert writes[-3:] == [('payments/methods/prepare', 'POST'),
                                       ('payments/mobilpay/registrations/synthetic-new/complete', 'POST'), (PATH, 'POST')]
        assert saved_contacts == [dict(name=USER['name'], phone='01012345678', email=USER['email'])]
        quote.update(status='AVAILABLE', can_cancel=False, conversion_id=None, charge_now=True)
        dialog = open_management()
        dialog.get_by_label('새 카드 별칭').fill('새 카드')
        dialog.get_by_role('checkbox', name='자동결제에 동의합니다', exact=False).check()
        dialog.get_by_role('button', name='카드 등록하고 19,000원 결제').click()
        expect(dialog.get_by_text('첫 카드 결제 결과를 확인하고 있습니다.', exact=False)).to_be_visible()
        assert writes[-3:] == [('payments/methods/prepare', 'POST'),
                               ('payments/mobilpay/registrations/synthetic-new/complete', 'POST'), (PATH, 'POST')]
        writes.clear()
        quote.update(status='AVAILABLE', can_cancel=False, conversion_id=None, charge_now=False)
        quote['methods'] = [CARD, {**CARD, 'id': 'card-other', 'alias': '다른 카드'}]
        dialog = open_management()
        consent = dialog.get_by_role('checkbox')
        submit = dialog.get_by_role('button', name='자동결제 전환 예약')
        expect(submit).to_be_disabled()
        dialog.get_by_role('combobox').click()
        page.get_by_role('option', name='월 구독 카드', exact=False).click()
        expect(submit).to_be_disabled()
        consent.check()
        expect(submit).to_have_css('background-color', 'rgb(0, 107, 71)')
        expect(submit).to_have_css('color', 'rgb(255, 255, 255)')
        assert submit.bounding_box()['height'] >= 44
        submit.click()
        dialog.get_by_role('button', name='전환 예약 취소').click()
        submit = dialog.get_by_role('button', name='19,000원 결제하고 전환')
        expect(submit).to_be_disabled()
        expect(dialog.get_by_text('다음 정기결제 예정일은', exact=False)).to_contain_text('2030년 2월 1일')
        dialog.get_by_role('combobox').click()
        page.get_by_role('option', name='월 구독 카드', exact=False).click()
        consent.check()
        stale.append(True)
        submit.click()
        expect(dialog.get_by_text('입금 내역 또는 구독 정보가 변경됐습니다.', exact=False)).to_be_visible()
        expect(submit).to_have_count(0)
        dialog.get_by_role('button', name='구독 상태 확인').click()
        expect(submit).to_be_disabled()
        dialog.get_by_role('combobox').click()
        page.get_by_role('option', name='월 구독 카드', exact=False).click()
        consent.check()
        submit.click()
        dialog.get_by_role('button', name='구독 상태 확인').click()
        expect(dialog.get_by_text('첫 카드 결제 결과를 확인하고 있습니다.', exact=False)).to_be_visible()
        expect(dialog.get_by_role('checkbox')).to_have_count(0)
        assert writes == [(PATH, 'POST'), (PATH, 'DELETE'), (PATH, 'POST'), (PATH, 'POST')]
        assert not errors, errors
        context.close()
    browser.close()
print('Manual conversion desktop/mobile scenarios passed')
