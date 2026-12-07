import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {animationIds, buildAnimations, animationHTML, bindAnimations} from '../web/anim/index.js';
import {lll, modpow, isqrt, iroot, order} from '../web/anim/math.js';
import {setLang} from '../web/i18n.js';
import {bookModel, guideHTML} from '../web/book.js';
import {lintScene} from './anim-lint.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// npm run check builds first; read that output instead of rebuilding in parallel.
const data = JSON.parse(await fs.readFile(path.join(root, 'dist/data.json'), 'utf8'));

test('every registered animation belongs to a guide page', () => {
  const guides = new Set(data.guides.map(guide => guide.id));
  for (const id of animationIds()) assert.ok(guides.has(id), `${id} is not a guide`);
});

for (const lang of ['zh', 'en']) {
  test(`animations build and pass the layout checks (${lang})`, () => {
    setLang(lang, {persist: false, emit: false});
    try {
      for (const id of animationIds()) buildAnimations(id).forEach((scene, i) => assert.deepEqual(lintScene(scene), [], `${id}#${i + 1} [${lang}]`));
    } finally {
      setLang('zh', {persist: false, emit: false});
    }
  });
}

test('the guide page carries the animation section after the diagram', () => {
  const model = bookModel(data);
  for (const id of animationIds()) {
    const {html, aside} = guideHTML(model, data, id);
    assert.match(html, new RegExp(`<section class="ch-section" id="animation">[\\s\\S]*data-anim="${id}"`), id);
    assert.ok(html.indexOf('id="diagram"') < html.indexOf('id="animation"') && html.indexOf('id="animation"') < html.indexOf('id="math"'), `${id}: section order`);
    assert.match(aside, /section=animation/, `${id}: outline entry`);
  }
});

test('the player steps, seeks and keeps the caption in step with the picture', () => {
  const id = animationIds()[0];
  const dom = new JSDOM(`<main>${animationHTML(id)}</main>`, {pretendToBeVisual: true});
  const {document, Event} = dom.window, main = document.querySelector('main');
  bindAnimations(main);
  bindAnimations(main); // a second call after a re-render must not double-bind
  const fig = main.querySelector('[data-anim]'), caption = fig.querySelector('[data-anim-caption]');
  const steps = [...fig.querySelectorAll('[data-anim-step]')].map(li => li.textContent);
  const visible = k => [...fig.querySelectorAll('svg [data-a]')].filter(el => el.classList.contains('an-on')).length;
  const expected = k => [...fig.querySelectorAll('svg [data-a]')].filter(el => Number(el.dataset.a) <= k && (el.dataset.z == null || Number(el.dataset.z) >= k)).length;
  assert.equal(fig.dataset.frame, '0');
  assert.equal(caption.textContent, steps[0]);
  assert.equal(visible(0), expected(0));
  fig.querySelector('[data-anim-next]').click();
  assert.equal(fig.dataset.frame, '1');
  assert.equal(caption.textContent, steps[1]);
  assert.equal(visible(1), expected(1));
  fig.querySelector('[data-anim-prev]').click();
  fig.querySelector('[data-anim-prev]').click();
  assert.equal(fig.dataset.frame, '0');
  const seek = fig.querySelector('[data-anim-seek]'), last = steps.length - 1;
  seek.value = String(last);
  seek.dispatchEvent(new Event('input', {bubbles: true}));
  assert.equal(fig.dataset.frame, String(last));
  assert.equal(caption.textContent, steps[last]);
  assert.equal(fig.querySelector('[data-anim-status]').textContent, `${last + 1} / ${steps.length}`);
  assert.equal(visible(last), expected(last));
  assert.match(fig.querySelector('[data-anim-play]').textContent, /重播|Replay/);
  fig.querySelector('[data-anim-next]').click();
  assert.equal(fig.dataset.frame, String(last), 'next stops at the last frame');
  fig.querySelector('[data-anim-step="2"]').click();
  assert.equal(fig.dataset.frame, '2');
  const mover = fig.querySelector('svg [data-m]');
  if (mover) assert.match(mover.style.transform, /^translate\(/);
  dom.window.close();
});

test('exact integer helpers', () => {
  assert.equal(modpow(2n, 343413n, 1373653n), 890592n);
  assert.equal(isqrt(10403n), 101n);
  assert.equal(iroot(31n, 3), 3n);
  assert.equal(order(2n, 29n), 28n);
  // LLL keeps the lattice (same determinant up to sign) and returns a short first row.
  const reduced = lll([[1n, 1n, 1n], [-1n, 0n, 2n], [3n, 5n, 6n]]);
  const det = m => m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
  const abs = v => (v < 0n ? -v : v);
  assert.equal(abs(det(reduced)), abs(det([[1n, 1n, 1n], [-1n, 0n, 2n], [3n, 5n, 6n]])));
  assert.equal(reduced[0].reduce((sum, x) => sum + x * x, 0n), 1n);
});
