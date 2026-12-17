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
        quote['options'] = {
            'BASIC': dict(name='베이직 월 구독', amount=19000, cockles=300, quote_id='synthetic-quote'),
            'STANDARD': dict(name='스탠다드 월 구독', amount=29000, cockles=500, quote_id='standard-quote'),
            'PRO': dict(name='프로 월 구독', amount=49000, cockles=1000, quote_id='pro-quote'),
        }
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
                'proposals/prompt-options': [],
                'dashboard': None, 'crm/summary': None,
                'auth/me': USER, 'users/me/profile': USER, 'users/me/plan': PLAN, 'auth/connections': [],
                'payments/config': dict(provider='MOBILPAY', enabled=True, eligible=True, policyVersion='policy', products=quote['options']),
                'payments/me': dict(orders=[]), 'payments/methods': dict(cards=[]), 'points/me': dict(total_points=0),
            }.get(path, {})
            if path.startswith('payments/') and request.method in ('POST', 'DELETE'):
                writes.append((path, request.method))
            if path == 'users/me/profile/payment-contact' and request.method == 'PATCH':
                saved_contacts.append(request.post_data_json)
                body = {**USER, **request.post_data_json}
            if path in ('payments/methods/prepare', PATH + '/prepare'):
                assert request.post_data_json['alias'] == '새 카드'
                body = dict(provider='MOBILPAY', idempotency_key='a'*32, issueId='synthetic-new', launchUrl=url.scheme + '://' + url.netloc + '/api/v1/payments/mobilpay/launch')
            if path == 'payments/mobilpay/launch':
                message = dict(type='bojogae:mobilpay-return', issueId='synthetic-new', canceled=bool(cancel_auth))
                route.fulfill(content_type='text/html', body='<script>window.opener.postMessage(' + json.dumps(message) + ',' + json.dumps(BASE) + ')</script>')
                return
            if path == 'payments/mobilpay/registrations/synthetic-new/complete':
                body = dict(status='REGISTERED', method_id=registered_card)
            if path == PATH + '/confirm':
                data = request.post_data_json
                assert data['plan_code'] == 'BASIC' and data['idempotency_key'] == 'a'*32
                assert data['alias'] == '새 카드' and data['accepted'] and data['quote_id'] == quote['quote_id']
                body = dict(status='PENDING')
            if path == PATH:
                if request.method == 'POST':
                    data = request.post_data_json
                    if data['plan_code'] == 'PRO':
                        assert data['quote_id'] == 'pro-quote'
                        quote.update(plan_code='PRO', amount=49000, quote_id='pro-quote')
                    else:
                        assert data['plan_code'] == 'BASIC'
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

        def check_hint(button, field, message):
            before = list(writes)
            messages = []
            def record_alert(alert):
                messages.append(alert.message)
                alert.accept()
            page.once('dialog', record_alert)
            button.click()
            assert messages == [message], messages
            expect(field).to_be_focused()
            expect(field).to_be_in_viewport()
            assert writes == before

        def open_management():
            page.goto(BASE + '/profile')
            page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
            page.get_by_role('dialog').get_by_role('button', name='카드결제로 전환').click()
            return page.get_by_role('dialog', name='카드결제로 전환')

        PLAN['is_manual_subscription'] = False
        page.goto(BASE + '/profile')
        page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
        page.get_by_role('button', name='구독 시작', exact=True).click()
        signup = page.get_by_role('dialog', name='구독 시작·카드 등록')
        expect(signup.get_by_role('radio')).to_have_count(3)
        expect(signup.get_by_label('카드 별칭')).to_be_visible()
        check_hint(signup.get_by_role('button', name='첫 구독 결제'), signup.get_by_label('카드 별칭'), '카드 별칭을 입력해 주세요.')
        signup.get_by_role('button', name='결제 팝업 닫기').click()
        PLAN['is_manual_subscription'] = True
        page.goto(BASE + '/profile')
        panel = page.locator('#plan')
        link = panel.get_by_role('button', name='카드결제로 전환')
        expect(link).to_have_css('background-color', 'rgb(0, 107, 71)')
        expect(link).to_have_css('color', 'rgb(255, 255, 255)')
        button = link.bounding_box()
        grid = panel.locator(':scope > .grid')
        assert abs(button['width'] - grid.bounding_box()['width']) < 1 and button['height'] >= 56
        cards = grid.locator(':scope > div')
        expect(cards).to_have_count(3)
        boxes = [card.bounding_box() for card in cards.all()]
        assert button['y'] + button['height'] <= boxes[0]['y']
        if width == 1280:
            assert len({box['y'] for box in boxes}) == 1
        else:
            assert all(a['y'] + a['height'] <= b['y'] for a, b in zip(boxes, boxes[1:]))
        link.click()
        dialog = page.get_by_role('dialog', name='카드결제로 전환')
        expect(dialog.get_by_role('radio')).to_have_count(3)
        expect(dialog.get_by_role('radio').first).to_be_checked()
        assert page.url == BASE + '/profile'
        dialog.get_by_role('button', name='결제 팝업 닫기').click()
        expect(dialog).to_have_count(0)
        USER.update(is_impersonating=True, impersonation_session_id=71)
        page.reload()
        later = page.get_by_role('button', name='나중에 하기', exact=True)
        later.click()
        page.reload()
        expect(link).to_be_visible()
        expect(later).to_have_count(0)
        USER['impersonation_session_id'] = 72
        page.goto(BASE + '/home')
        page.get_by_role('dialog').get_by_role('button', name='카드결제로 전환').click()
        expect(page).to_have_url(BASE + '/profile')
        expect(dialog.get_by_role('radio')).to_have_count(3)
        dialog.get_by_role('button', name='결제 팝업 닫기').click()
        page.reload()
        expect(link).to_be_visible()
        expect(dialog).to_have_count(0)
        USER.update(is_impersonating=False, impersonation_session_id=None)
        page.evaluate("sessionStorage.setItem('bojoge:pending-social-login-provider', 'kakao')")
        page.reload()
        page.get_by_role('dialog').get_by_role('button', name='카드결제로 전환').click()
        expect(dialog.get_by_role('radio')).to_have_count(3)
        assert page.url == BASE + '/profile'
        primary = dialog.locator('.profile-conversion-submit')
        cancel_button = dialog.get_by_role('button', name='수동 구독 해지')
        expect(cancel_button).to_be_visible()
        assert primary.bounding_box()['width'] > 1.5 * cancel_button.bounding_box()['width']
        expect(primary).to_be_in_viewport()
        dialog.get_by_role('checkbox', name='자동결제에 동의합니다').check()
        dialog.locator('label.profile-plan-option').last.click()
        expect(dialog.get_by_role('checkbox', name='자동결제에 동의합니다')).not_to_be_checked()
        expect(dialog.get_by_text('첫 카드 결제는', exact=False)).to_contain_text('49,000원')
        dialog.locator('label.profile-plan-option').first.click()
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
            expect(dialog).to_contain_text('1,000원 승인 및 전액 취소')
            alias.fill('새 카드')
            check_field_layout()
            dialog.get_by_role('checkbox', name='자동결제에 동의합니다', exact=False).check()
            phone = dialog.get_by_label('휴대폰 번호')
            phone.fill('123')
            check_hint(dialog.get_by_role('button', name='카드 등록하고 자동결제로 전환'), phone, '휴대폰 번호를 확인해 주세요.')
            phone.fill(USER['phone'])
            if not cancel:
                dialog.locator('label.profile-plan-option').last.click()
                dialog.get_by_role('checkbox', name='자동결제에 동의합니다').check()
                dialog.get_by_role('checkbox', name='입력한 정보를 내정보에도 저장').check()
            dialog.get_by_role('button', name='카드 등록하고 자동결제로 전환').click()
            if cancel:
                expect(dialog.get_by_text('카드 인증이 취소되었습니다.', exact=True)).to_be_visible()
                assert writes == [('payments/methods/prepare', 'POST')]
            else:
                expect(dialog.get_by_role('button', name='전환 예약 취소')).to_be_visible()
                expect(dialog.get_by_text('프로 자동결제 전환이 예약됐습니다.', exact=False)).to_contain_text('49,000원')
                assert writes[-3:] == [('payments/methods/prepare', 'POST'),
                                       ('payments/mobilpay/registrations/synthetic-new/complete', 'POST'), (PATH, 'POST')]
        quote.update(plan_code='BASIC', amount=19000, quote_id='synthetic-quote')
        assert saved_contacts == [dict(name=USER['name'], phone='01012345678', email=USER['email'])]
        quote.update(status='AVAILABLE', can_cancel=False, conversion_id=None, charge_now=True)
        dialog = open_management()
        expect(dialog).not_to_contain_text('1,000원')
        expect(dialog).to_contain_text('19,000원을 지금 결제')
        writes.clear()
        def check_consent_alert(button):
            agreement = dialog.get_by_role('checkbox', name='자동결제에 동의합니다')
            expect(button).to_have_css('background-color', 'rgb(230, 234, 238)')
            check_hint(button, agreement, '이용약관과 자동결제 동의 항목에 체크해 주세요.')
            expect(agreement).not_to_be_checked()

        immediate = dialog.get_by_role('button', name='카드 등록하고 19,000원 결제')
        alias = dialog.get_by_label('새 카드 별칭')
        check_hint(immediate, alias, '카드 별칭을 입력해 주세요.')
        alias.fill('새 카드')
        check_consent_alert(immediate)
        dialog.get_by_role('checkbox', name='자동결제에 동의합니다', exact=False).check()
        dialog.get_by_role('button', name='카드 등록하고 19,000원 결제').click()
        expect(dialog.get_by_text('첫 카드 결제 결과를 확인하고 있습니다.', exact=False)).to_be_visible()
        assert writes == [(PATH + '/prepare', 'POST'), (PATH + '/confirm', 'POST')]
        writes.clear()
        quote.update(status='AVAILABLE', can_cancel=False, conversion_id=None, charge_now=False)
        quote['methods'] = [CARD, {**CARD, 'id': 'card-other', 'alias': '다른 카드'}]
        dialog = open_management()
        consent = dialog.get_by_role('checkbox')
        submit = dialog.get_by_role('button', name='자동결제 전환 예약')
        check_hint(submit, dialog.get_by_role('combobox'), '결제에 사용할 카드를 선택해 주세요.')
        dialog.get_by_role('combobox').click()
        page.get_by_role('option', name='월 구독 카드', exact=False).click()
        check_consent_alert(submit)
        consent.check()
        expect(submit).to_have_css('background-color', 'rgb(0, 107, 71)')
        expect(submit).to_have_css('color', 'rgb(255, 255, 255)')
        assert submit.bounding_box()['height'] >= 44
        submit.click()
        dialog.get_by_role('button', name='전환 예약 취소').click()
        submit = dialog.get_by_role('button', name='19,000원 결제하고 전환')
        check_hint(submit, dialog.get_by_role('combobox'), '결제에 사용할 카드를 선택해 주세요.')
        expect(dialog.get_by_text('다음 정기결제 예정일은', exact=False)).to_contain_text('2030년 2월 1일')
        dialog.get_by_role('combobox').click()
        page.get_by_role('option', name='월 구독 카드', exact=False).click()
        consent.check()
        stale.append(True)
        submit.click()
        expect(dialog.get_by_text('입금 내역 또는 구독 정보가 변경됐습니다.', exact=False)).to_be_visible()
        expect(submit).to_have_count(0)
        dialog.get_by_role('button', name='구독 상태 확인').click()
        check_hint(submit, dialog.get_by_role('combobox'), '결제에 사용할 카드를 선택해 주세요.')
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
