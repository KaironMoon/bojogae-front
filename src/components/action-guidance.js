// Resolve within the nearest form or dialog, including MUI controls and portal footers.
const control = 'input:not([type="hidden"]),textarea,select,[role="combobox"],[contenteditable="true"],button,a[href],[tabindex]';
const boundary = 'form,[role="dialog"],[role="alertdialog"],main';

function focusTarget(element) {
  if (!element) return null;
  const editor = element.querySelector('[contenteditable="true"]');
  if (editor?.getClientRects().length) return editor;
  const nodes = element.matches(control) ? [element] : element.querySelectorAll(control);
  return Array.from(nodes).find(node => !node.matches(':disabled,[aria-disabled="true"]') && node.getClientRects().length);
}

function findField(button, field) {
  if (!field) return null;
  const selector = '[data-guide-field="' + CSS.escape(field) + '"]';
  for (let scope = button.parentElement; scope; scope = scope.parentElement) {
    const matches = Array.from(scope.querySelectorAll(selector)).map(focusTarget).filter(Boolean);
    if (matches.length) return matches[0];
    if (scope.matches(boundary)) break;
  }
  return null;
}

export function showActionHint(button, { message, field }) {
  const target = findField(button, field);
  window.alert(message);
  if (!target?.isConnected) return;
  target.scrollIntoView({ block: 'center', inline: 'nearest' });
  target.focus({ preventScroll: true });
  const highlight = target.closest('.MuiCheckbox-root') || target;
  highlight.classList.add('action-focus');
  target.addEventListener('blur', () => highlight.classList.remove('action-focus'), { once: true });
}

function explain(button) {
  const containerReason = button.parentElement?.closest('[data-disabled-reason]')?.dataset.disabledReason;
  if (!button.dataset.disabledReason && containerReason) {
    window.alert(containerReason);
    return;
  }
  if (button.closest('.MuiPagination-root')) {
    const items = button.closest('ul')?.querySelectorAll('button');
    const first = items?.[0] === button;
    window.alert(first ? '첫 페이지입니다. 이전 페이지가 없습니다.' : '마지막 페이지입니다. 다음 페이지가 없습니다.');
    return;
  }
  if (button.getAttribute('aria-busy') === 'true' || button.querySelector('[role="progressbar"]')) {
    window.alert('처리 중입니다. 완료된 후 다시 시도해 주세요.');
    return;
  }
  const { disabledReason, focusField } = button.dataset;
  if (disabledReason) {
    showActionHint(button, { message: disabledReason, field: focusField });
    return;
  }
  const scope = button.form || button.closest('[role="dialog"]');
  const invalid = scope && Array.from(scope.querySelectorAll('input:invalid,textarea:invalid,select:invalid,[aria-invalid="true"]'))
    .find(node => focusTarget(node));
  if (invalid) {
    const label = invalid.labels?.[0]?.textContent || invalid.getAttribute('aria-label') || invalid.placeholder;
    window.alert([label, invalid.validationMessage || '입력 내용을 확인해 주세요.'].filter(Boolean).join('\n'));
    invalid.scrollIntoView({ block: 'center' });
    invalid.focus({ preventScroll: true });
    return;
  }
  const description = button.getAttribute('aria-describedby')?.split(/\s+/)
    .map(id => document.getElementById(id)?.textContent?.trim()).filter(Boolean).join(' ');
  window.alert(description || button.title || '버튼이 비활성화되어 있습니다. 이 화면에서 사유를 제공하지 않았습니다.');
}

// Disabled native controls suppress clicks. Observe taps without enabling the original action.
export function installActionGuidance() {
  let press;
  function blockDisabledClick(event) {
    if (!event.target.closest('[role="button"][aria-disabled="true"],a.MuiButtonBase-root[aria-disabled="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
  }
  function down(event) {
    const button = event.target.closest('button:disabled,input[type="submit"]:disabled,input[type="button"]:disabled,[role="button"][aria-disabled="true"],a.MuiButtonBase-root[aria-disabled="true"]');
    press = button && event.isPrimary && event.button === 0
      ? { button, id: event.pointerId, x: event.clientX, y: event.clientY } : null;
    // Touch compatibility mouse events can move focus back after the alert.
    if (press && event.cancelable) event.preventDefault();
  }
  function up(event) {
    const start = press;
    press = null;
    if (!start || start.id !== event.pointerId || !start.button.contains(event.target)) return;
    if (Math.hypot(event.clientX - start.x, event.clientY - start.y) > 10) return;
    if (start.button.matches(':disabled,[aria-disabled="true"]')) explain(start.button);
  }
  function cancel() { press = null; }
  document.addEventListener('click', blockDisabledClick, true);
  document.addEventListener('pointerdown', down, true);
  document.addEventListener('pointerup', up, true);
  document.addEventListener('pointercancel', cancel, true);
  return () => {
    document.removeEventListener('click', blockDisabledClick, true);
    document.removeEventListener('pointerdown', down, true);
    document.removeEventListener('pointerup', up, true);
    document.removeEventListener('pointercancel', cancel, true);
  };
}
