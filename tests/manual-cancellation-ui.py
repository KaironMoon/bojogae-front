"""Verify self-service manual cancellation with synthetic member data and all money requests intercepted."""
import json
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('UI_BASE', 'http://localhost:3301')
PATH = 'payments/subscription/manual-cancellation'
USER = dict(id=71, role='USER', status='ACTIVE', is_impersonating=True, group_id=None,
            plan_code='STANDARD', display_name='테스트 회원', email='ui@example.test')


with sync_playwright() as playwright:
    browser = playwright.chromium.launch(channel=os.environ.get('PLAYWRIGHT_CHANNEL'), headless=True)
    for width in (390, 1280):
        context = browser.new_context(viewport=dict(width=width, height=950), service_workers='block')
        plan = dict(plan_code='STANDARD', is_manual_subscription=True, monthly_points=500,
                    current_period_end='2030-01-01T00:00:00Z')
        preview = dict(status='AVAILABLE', quote_id='quote-1', monthly_points=237, conversion_scheduled=True,
                       period_end='2030-02-01T00:00:00Z', can_end_now=True, can_end_period=True,
                       period_end_due_now=False)
        writes = []
        errors = []
        stale_once = [True]

        def mock(route):
            request = route.request
            if '/api/v1/' not in request.url:
                if request.url.startswith(BASE + '/'):
                    route.continue_()
                else:
                    route.abort()
                return
            path = urlsplit(request.url).path.partition('/api/v1/')[2]
            headers = {'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Credentials': 'true',
                       'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': '*'}
            if request.method == 'OPTIONS':
                route.fulfill(status=204, headers=headers)
                return
            body = {'auth/me': USER, 'users/me/profile': USER, 'users/me/plan': plan, 'auth/connections': [],
                    'payments/config': dict(enabled=False, eligible=True, products={}), 'points/me': dict(total_points=237),
                    PATH: preview}.get(path, {})
            if request.method == 'POST' and path.startswith('payments/'):
                data = request.post_data_json
                writes.append((path, data))
                assert path == PATH and data['accepted'] is True and data['idempotency_key']
                assert data['quote_id'] == preview['quote_id']
                if stale_once:
                    stale_once.clear()
                    preview['quote_id'] = 'quote-2'
                    route.fulfill(status=409, headers=headers, content_type='application/json',
                                  body=json.dumps({'detail': 'manual_cancellation_quote_changed'}))
                    return
                if data['mode'] == 'PERIOD_END':
                    preview.update(status='SCHEDULED', quote_id='quote-3', conversion_scheduled=False)
                    body = dict(status='SCHEDULED', period_end=preview['period_end'], refund_review_status=None)
                else:
                    assert data['mode'] == 'IMMEDIATE'
                    plan['is_manual_subscription'] = False
                    body = dict(status='ENDED', period_end=None, refund_review_status='PENDING')
            route.fulfill(status=200, content_type='application/json', body=json.dumps(body), headers=headers)

        context.route('**/*', mock)
        page = context.new_page()
        page.on('pageerror', lambda err: errors.append(str(err)))
        page.goto(BASE + '/profile')
        page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
        panel = page.get_by_role('dialog')
        panel.get_by_role('button', name='수동 구독 해지', exact=True).click()
        expect(panel.get_by_text('해지를 확정하면 예약된 자동결제 전환도 함께 취소됩니다.')).to_be_visible()
        expect(panel.get_by_text('납부한 이용기간은', exact=False)).to_contain_text('2030년 2월 1일')
        submit = panel.get_by_role('button', name='이용기간 종료 후 해지 확정')
        alerts = []
        page.once('dialog', lambda alert: (alerts.append(alert.message), alert.accept()))
        submit.click()
        assert alerts == ['수동 구독 해지 동의 항목에 체크해 주세요.']
        expect(panel.get_by_role('checkbox')).to_be_focused()
        panel.get_by_role('checkbox').check()
        submit.click()
        expect(panel.get_by_text('입금 내역이나 잔여 월 꼬막이 달라졌습니다.', exact=False)).to_be_visible()
        panel.get_by_role('button', name='다시 확인').click()
        alerts = []
        page.once('dialog', lambda alert: (alerts.append(alert.message), alert.accept()))
        submit.click()
        assert alerts == ['수동 구독 해지 동의 항목에 체크해 주세요.']
        expect(panel.get_by_role('checkbox')).to_be_focused()
        panel.get_by_role('checkbox').check()
        submit.click()
        expect(panel.get_by_text('수동 구독 해지가 예약됐습니다.', exact=False)).to_be_visible()
        panel.get_by_role('button', name='즉시 종료하기').click()
        expect(panel.get_by_text('즉시 종료하면 남은 월 꼬막 237개가 소멸합니다.', exact=False)).to_be_visible()
        expect(panel.get_by_role('radio', name='납부한 이용기간 종료 후 해지')).to_have_count(0)
        if os.environ.get('UI_SCREENSHOT_DIR'):
            page.screenshot(path=os.path.join(os.environ['UI_SCREENSHOT_DIR'], f'cancellation-{width}.png'))
        panel.get_by_role('checkbox').check()
        panel.get_by_role('button', name='즉시 종료 및 검토 요청').click()
        expect(panel.get_by_text('입금액 환불 검토를 접수했습니다.', exact=False)).to_be_visible()
        assert [data['mode'] for _, data in writes] == ['PERIOD_END', 'PERIOD_END', 'IMMEDIATE']
        def reopen():
            page.goto(BASE + '/profile')
            page.locator('#plan').get_by_role('button', name='구독 관리', exact=True).click()
            panel.get_by_role('button', name='수동 구독 해지', exact=True).click()

        plan['is_manual_subscription'] = True
        preview.update(status='AVAILABLE', quote_id='quote-4', can_end_period=False, can_end_now=False,
                       block_reason='payment_pending_review', conversion_scheduled=False)
        reopen()
        expect(panel.get_by_text('첫 카드 결제 결과를 확인 중입니다.', exact=False)).to_be_visible()
        expect(panel.get_by_role('checkbox')).to_be_disabled()
        expect(panel.get_by_role('radio').first).to_be_disabled()
        expect(panel.get_by_role('radio').last).to_be_disabled()

        preview.update(period_end_due_now=True, period_end='2020-01-01T00:00:00Z', can_end_period=True,
                       block_reason='manual_subscription_usage_pending')
        reopen()
        expect(panel.get_by_text('남은 납부 기간이 없어 지금 구독이 종료됩니다.')).to_be_visible()
        expect(panel.get_by_role('radio', name='즉시 종료 및 입금액 환불 검토 요청')).to_be_disabled()
        expect(panel.get_by_role('radio', name='납부 기간 만료로 구독 종료')).to_be_checked()
        assert len(writes) == 3
        assert not errors, errors
        context.close()
    browser.close()
print('Manual cancellation desktop/mobile, PG disabled, impersonation and stale quote scenarios passed')
