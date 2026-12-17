"""Check disabled actions on desktop and touch without sending real API requests."""
import os
from urllib.parse import urlsplit

from playwright.sync_api import expect, sync_playwright

BASE = os.environ.get('UI_BASE', 'http://localhost:3301')


def mock(route):
    request = route.request
    path = urlsplit(request.url).path
    if '/api/v1/' not in path:
        return route.continue_() if request.url.startswith(BASE + '/') else route.abort()
    if request.method not in ('GET', 'OPTIONS') and not path.endswith('/analytics/collect'):
        writes.append(path)
    responses = {
        '/api/v1/auth/me': dict(id=7, role='USER', status='ACTIVE', plan_code='BASIC',
                                name='테스트', email='test@example.test', group_id=None),
        '/api/v1/payments/config': dict(enabled=True, eligible=True, provider='PORTONE', products={}),
        '/api/v1/payments/methods': dict(change_block_reason='schedule_change_too_late', cards=[
            dict(id=str(i), status='ACTIVE', name='테스트 카드', selected=i == 0, can_delete=False,
                 can_select=False, delete_block_reason=reason)
            for i, reason in enumerate(('payment_method_in_use', 'payment_pending_review'))
        ]),
        '/api/v1/proposals/prompt-options': [],
    } if logged_in else {}
    route.fulfill(status=401 if not logged_in and path.endswith('/auth/me') and request.method == 'GET' else 200,
                  json=responses.get(path, {}), headers={'Access-Control-Allow-Origin': BASE, 'Access-Control-Allow-Credentials': 'true',
                                    'Access-Control-Allow-Headers': '*'})


def check(field, message, target):
    button = page.locator(f'button[data-focus-field="{field}"]:visible').first
    expect(button).to_be_disabled()
    button.scroll_into_view_if_needed()
    box = button.bounding_box()
    alerts.clear()
    press(box['x'] + box['width']/2, box['y'] + box['height']/2)
    expect(target).to_be_focused(timeout=3000)
    assert len(alerts) == 1 and message in alerts[0], alerts


with sync_playwright() as pw:
    browser = pw.chromium.launch(channel=os.getenv('PLAYWRIGHT_CHANNEL'))
    for touch in (False, True):
        context = browser.new_context(has_touch=touch, viewport={'width': 390 if touch else 1280, 'height': 860},
                                      service_workers='block')
        logged_in = False
        writes, alerts, errors = [], [], []
        context.route('**/*', mock)
        page = context.new_page()
        page.on('dialog', lambda d: (alerts.append(d.message), d.accept()))
        page.on('pageerror', lambda e: errors.append(str(e)))
        press = page.touchscreen.tap if touch else page.mouse.click
        page.goto(BASE + '/signup/group')
        terms = page.locator('[data-guide-field="terms"] input')
        check('terms', '약관', terms)
        expect(terms).not_to_be_checked()
        terms.check()
        expect(page.get_by_role('button', name='이메일 인증하고 신청하기')).to_be_enabled()
        page.goto(BASE + '/login?method=group')
        group = page.locator('button[data-guide-field="group"]')
        check('group', '그룹', group)
        group.click()
        query = page.locator('[data-guide-field="query"] input')
        query.fill('가')
        query.blur()
        check('query', '두 글자', query)
        query.fill('가나')
        expect(page.locator('button[data-focus-field="query"]')).to_be_enabled()
        logged_in = True
        page.goto(BASE + '/payment-methods')
        delete = page.get_by_role('button', name='카드 삭제')
        for button, message in [(delete.nth(0), '구독이나 결제 예약'), (delete.nth(1), '결제 상태 확인'),
                                (page.get_by_role('button', name='결제수단으로 사용'), '1시간 미만')]:
            expect(button).to_be_disabled()
            button.scroll_into_view_if_needed()
            box = button.bounding_box()
            alerts.clear()
            press(box['x'] + box['width']/2, box['y'] + box['height']/2)
            assert len(alerts) == 1 and message in alerts[0], (message, alerts)
        assert not writes and not errors, (writes, errors)
        context.close()
        print('touch' if touch else 'mouse', 'passed')
    browser.close()
