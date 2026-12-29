import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { createRequire } from 'node:module';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';

const require = createRequire(import.meta.url);
const { buildSync } = require(
  require.resolve('esbuild', {
    paths: [fileURLToPath(new URL('..', import.meta.url)), require.resolve('vite')],
  }),
);

const { outputFiles } = buildSync({ entryPoints: [fileURLToPath(new URL('../src/pages/claims/SignaturePad.jsx', import.meta.url))],
  bundle: true, packages: 'external', platform: 'node', format: 'cjs', jsx: 'automatic', write: false });
const compiled = { exports: {} };
new Function('require', 'module', 'exports', outputFiles[0].text)(createRequire(import.meta.url), compiled, compiled.exports);

test('서명 캔버스의 실제 그리기 버퍼 크기가 HTML 속성으로 전달된다', () => {
  const html = renderToStaticMarkup(React.createElement(compiled.exports.default, {
    label: '피보험자 서명', value: '', onChange: () => {}, disabled: false,
  }));
  const canvas = html.match(/<canvas\b[^>]*>/)?.[0];
  assert.ok(canvas);
  assert.match(canvas, /\bwidth="600"/);
  assert.match(canvas, /\bheight="170"/);
});

test('서명 캔버스는 모바일 터치 스크롤과 텍스트 선택을 차단하고 지정 높이를 반영한다', () => {
  const html = renderToStaticMarkup(React.createElement(compiled.exports.default, {
    label: '동의자 자필 전자서명', value: '', onChange: () => {}, disabled: false, canvasHeight: 280,
  }));
  const canvas = html.match(/<canvas\b[^>]*>/)?.[0];
  assert.ok(canvas);
  assert.match(canvas, /\bwidth="600"/);
  assert.match(canvas, /\bheight="280"/);
  assert.match(canvas, /touch-action:none/);
  assert.match(canvas, /user-select:none/);
});
