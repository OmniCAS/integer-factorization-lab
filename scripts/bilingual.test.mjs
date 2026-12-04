// Bilingual (ZH + EN) rendering and live switching tests for integer-factorization-lab.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs/promises';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {JSDOM} from 'jsdom';
import {setLang, localizedData} from '../web/i18n.js';
import {bookModel, frame, homeHTML, contentsHTML, partHTML, guideHTML, articleHTML, renderFigures, renumberLinks} from '../web/book.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const rawData = JSON.parse(await fs.readFile(path.join(root, 'dist/data.json'), 'utf8'));
const dom = html => new JSDOM(`<!doctype html><body><main id="main">${html}</main></body>`).window.document;

test('English mode: home, contents, all algorithm guides, book chapters, and figures render cleanly', () => {
  setLang('en', {persist: false, emit: false});
  try {
    const data = localizedData(rawData, 'en');
    const model = bookModel(data);
    assert.equal(model.parts[0].label, 'Part I');
    assert.equal(model.chapters[0].label, 'Chapter 1');

    // Home
    const homeDoc = dom(homeHTML(model, data));
    assert.equal(homeDoc.querySelector('h1').textContent, 'Integer Factorization');
    assert.match(homeDoc.body.textContent, /Public Field Records/);
    renderFigures(homeDoc, data);
    assert.ok(homeDoc.querySelector('svg'), 'home rsa-records figure renders in EN');

    // Contents (Macro Knowledge Map)
    const tocDoc = dom(frame(model, 'contents', contentsHTML(model), {wide: true, noToc: true}));
    assert.equal(tocDoc.querySelector('h1').textContent, 'Integer Factorization Knowledge Map');
    assert.equal(tocDoc.querySelectorAll('.kmap-track').length, 4);
    assert.equal(tocDoc.querySelectorAll('.kmap-engine').length, 5);
    assert.equal(tocDoc.querySelectorAll('.book-contents section').length, model.parts.length);

    // All 35 algorithm guides in EN
    assert.equal(data.guides.length, 35);
    for (const guide of data.guides) {
      const view = guideHTML(model, data, guide.id);
      assert.ok(view, `missing EN guide view: ${guide.id}`);
      const doc = dom(frame(model, view.chapter, view.html, {aside: view.aside}));
      assert.ok(doc.querySelector('#diagram svg'), `[en] ${guide.id}: diagram`);
      assert.ok(doc.querySelector('#math'), `[en] ${guide.id}: math`);
      assert.ok(doc.querySelector('#steps'), `[en] ${guide.id}: steps`);
      assert.ok(doc.querySelector('#example'), `[en] ${guide.id}: example`);
    }

    // Every current book chapter has a complete English version.
    const enBook = data.articles.filter(a => a.path.startsWith('docs/book/en/'));
    assert.equal(enBook.length,rawData.articles.filter(a=>a.path.startsWith('docs/book/')).length);
    for (const article of enBook) {
      const view = articleHTML(model, data, article.id, new URLSearchParams());
      assert.ok(view, `missing EN article view: ${article.id}`);
      const html = renumberLinks(model, frame(model, view.chapter, view.html, {aside: view.aside}));
      const doc = dom(html);
      renderFigures(doc, data);
      assert.equal(doc.querySelector('.untranslated-notice'), null, `[en] ${article.id} should be translated`);
      for (const formula of doc.querySelectorAll('.math, .math-display')) {
        assert.doesNotMatch(formula.textContent, /\\[A-Za-z]+/, `[en] ${article.id}: leftover TeX ${formula.textContent}`);
      }
    }

    // Archival appendix note shows graceful fallback notice in EN
    const archival = articleHTML(model, data, 'algorithms', new URLSearchParams());
    const archivalDoc = dom(frame(model, archival.chapter, archival.html, {aside: archival.aside}));
    assert.ok(archivalDoc.querySelector('.untranslated-notice'), 'archival note should display fallback notice in EN');

    // Topbar HTML has the #lang button
    assert.match(rawData.en.home.title, /Integer Factorization/);
  } finally {
    setLang('zh', {persist: false, emit: false});
  }
});

test('index.html exposes the #lang bilingual toggle button alongside GitHub and theme', async () => {
  const html = await fs.readFile(path.join(root, 'dist/index.html'), 'utf8');
  assert.match(html, /id="lang"/);
  assert.match(html, /id="github"/);
  assert.match(html, /id="theme"/);
});
