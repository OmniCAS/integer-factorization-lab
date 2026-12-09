// The "In Depth" sections of the algorithm pages (the `explain` field of a guide) and their
// static figures (web/guide-figures.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {guideFigureIds, guideFigureHTML} from '../web/guide-figures.js';
import {setLang, localizedData} from '../web/i18n.js';
import {bookModel, guideHTML} from '../web/book.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
// npm run check builds first; read that output instead of rebuilding in parallel.
const data = JSON.parse(await fs.readFile(path.join(root, 'dist/data.json'), 'utf8'));
const KEY_PAGES = ['ecm', 'pollard-rho', 'pollard-p-minus-1', 'quadratic-sieve', 'gnfs'];
const figuresOf = guide => (guide.explain ?? []).flatMap(block => block.body.filter(item => typeof item !== 'string').map(item => item.figure));
const inLang = (lang, run) => { setLang(lang, {persist: false, emit: false}); try { return run(); } finally { setLang('zh', {persist: false, emit: false}); } };

test('every figure is used by a page, and every page refers to figures that exist', () => {
  const known = new Set(guideFigureIds()), used = new Set();
  for (const guides of [data.guides, data.en.guides]) for (const guide of guides) for (const id of figuresOf(guide)) {
    assert.ok(known.has(id), `${guide.id}: unknown figure ${id}`);
    used.add(id);
  }
  assert.deepEqual([...known].filter(id => !used.has(id)), [], 'figures no page refers to');
});

test('both languages have the same blocks and figures; the key chapters are expanded', () => {
  const en = new Map(data.en.guides.map(guide => [guide.id, guide]));
  for (const guide of data.guides) {
    const other = en.get(guide.id);
    assert.equal(guide.explain?.length ?? 0, other.explain?.length ?? 0, `${guide.id}: number of blocks`);
    assert.deepEqual(figuresOf(guide), figuresOf(other), `${guide.id}: figures`);
    for (const block of [...(guide.explain ?? []), ...(other.explain ?? [])]) {
      assert.ok(block.title?.trim() && block.body.length, `${guide.id}: a block needs a title and a body`);
      for (const item of block.body) assert.ok(typeof item === 'string' ? item.trim().length > 15 : typeof item.figure === 'string', `${guide.id}: body item`);
    }
  }
  for (const id of KEY_PAGES) {
    const guide = en.get(id);
    assert.ok(guide.explain.length >= 3 && figuresOf(guide).length >= 2, `${id}: expanded text with figures`);
  }
});

for (const lang of ['zh', 'en']) {
  test(`figures draw with computed numbers and stay inside the picture (${lang})`, () => inLang(lang, () => {
    for (const id of guideFigureIds()) {
      const html = guideFigureHTML(id);
      assert.doesNotMatch(html, /NaN|undefined|Infinity|\[object/, `${id}: a value was not computed`);
      const figure = new JSDOM(html).window.document.querySelector('figure.guide-figure');
      const svg = figure.querySelector('svg'), [, , width, height] = svg.getAttribute('viewBox').split(' ').map(Number);
      assert.ok(figure.querySelector('.gf-title').textContent.trim() && figure.querySelector('figcaption').textContent.trim().length > 60, `${id}: title and note`);
      assert.ok(svg.querySelectorAll('text').length >= 4, `${id}: labels`);
      for (const node of svg.querySelectorAll('text')) {
        const x = Number(node.getAttribute('x')), y = Number(node.getAttribute('y'));
        // 6.6 px per character is an upper estimate for the 12 px label face (CJK counts double).
        const length = [...node.textContent].reduce((sum, c) => sum + (c.charCodeAt(0) > 0x2e7f ? 12 : 6.6), 0);
        const anchor = node.getAttribute('text-anchor'), vertical = node.getAttribute('class').includes('gf-rot');
        const left = vertical ? x - 8 : anchor === 'end' ? x - length : anchor === 'middle' ? x - length / 2 : x;
        const right = vertical ? x + 8 : left + length;
        assert.ok(left >= -2 && right <= width + 2 && y >= 8 && y <= height, `${id} [${lang}]: “${node.textContent}” leaves the picture (${Math.round(left)}…${Math.round(right)} of ${width}, y ${y} of ${height})`);
      }
    }
  }));

  test(`the key chapters show the In Depth section (${lang})`, () => inLang(lang, () => {
    const local = localizedData(data, lang), model = bookModel(local);
    for (const id of KEY_PAGES) {
      const page = new JSDOM(`<main>${guideHTML(model, local, id).html}</main>`).window.document;
      const guide = local.guides.find(item => item.id === id), section = page.querySelector('#explain');
      assert.ok(section, `${id}: section`);
      assert.equal(section.querySelectorAll('h3').length, guide.explain.length, `${id}: block titles`);
      assert.equal(section.querySelectorAll('figure.guide-figure svg').length, figuresOf(guide).length, `${id}: figures`);
      assert.doesNotMatch(section.textContent, /\$|\^|\*\*|_[A-Za-z{]/, `${id}: markup left in the text`);
      for (const link of section.querySelectorAll('a[href^="#/"]')) {
        const [, head, ref] = link.getAttribute('href').split('?')[0].split('/');
        assert.ok(model.chapter(head === 'algorithm' ? 'guide' : 'article', ref), `${id}: link ${link.getAttribute('href')}`);
      }
    }
    // A page without the field has no such section.
    assert.equal(new JSDOM(guideHTML(model, local, 'fermat').html).window.document.querySelector('#explain'), null);
  }));
}
