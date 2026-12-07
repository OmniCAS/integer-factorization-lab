// Static checks for an animation scene (web/anim): well-formed SVG, timing attributes inside the
// frame range, every frame changes something, and — from estimated text boxes — no label outside
// the picture and no two labels on top of each other while both are visible.
//
//   node scripts/anim-lint.mjs            all registered animations, both languages
//   node scripts/anim-lint.mjs aks shor   only these ids

import {JSDOM} from 'jsdom';
import {fileURLToPath} from 'node:url';

const SIZE = {'an-t': 13, 'an-s': 11, 'an-xs': 10, 'an-l': 11, 'an-m': 12, 'an-b': 15, 'an-ok': 15, 'an-no': 15};
const WIDE = /[ᄀ-ᅟ⺀-鿿가-힣豈-﫿︰-﹏＀-｠￠-￦①-⓿]/;
const SMALL = /[⁰¹²³⁴-⁹⁺⁻ᵃ-ᵿ₀-₉ⁿⁱ]/;

function charWidth(ch, mono) {
  if (WIDE.test(ch)) return 1;
  if (mono) return 0.6;
  if (ch === ' ') return 0.3;
  if (SMALL.test(ch)) return 0.4;
  if (/[ilI.,:;'|!·()[\]]/.test(ch)) return 0.33;
  if (/[a-z0-9]/.test(ch)) return 0.56;
  return 0.66;
}

function textBox(el) {
  const cls = [...el.classList].find(name => SIZE[name]) || 'an-t', size = SIZE[cls];
  const width = [...el.textContent].reduce((sum, ch) => sum + charWidth(ch, cls === 'an-m'), 0) * size;
  const x = Number(el.getAttribute('x')), y = Number(el.getAttribute('y')), anchor = el.getAttribute('text-anchor') || 'start';
  const left = anchor === 'middle' ? x - width / 2 : anchor === 'end' ? x - width : x;
  return {left, right: left + width, top: y - size * 0.8, bottom: y + size * 0.25};
}

const frameList = value => value.split(';').map(part => Number(part.slice(0, part.indexOf(':'))));

/** Issues found in a scene {w, h, svg, captions}; an empty list means it passes. */
export function lintScene(scene) {
  const issues = [], n = scene.captions.length;
  if (n < 4) issues.push(`only ${n} frames`);
  scene.captions.forEach((caption, k) => { if (!String(caption).trim()) issues.push(`frame ${k}: empty caption`); });
  const all = scene.svg + scene.captions.join('\n') + scene.input + (scene.title || '') + (scene.lead || []).join('\n');
  for (const bad of ['undefined', 'NaN', '[object', 'null']) if (all.includes(bad)) issues.push(`output contains "${bad}"`);
  let doc;
  try {
    doc = new JSDOM(`<svg xmlns="http://www.w3.org/2000/svg">${scene.svg}</svg>`, {contentType: 'image/svg+xml'}).window.document;
  } catch (error) {
    return [...issues, `SVG does not parse: ${error.message}`];
  }
  const changed = new Set([0]);
  for (const el of doc.querySelectorAll('[data-a],[data-z],[data-h],[data-s],[data-m],[data-rot]')) {
    const tag = `<${el.tagName} ${[...el.attributes].filter(attr => attr.name.startsWith('data-')).map(attr => `${attr.name}="${attr.value}"`).join(' ')}>`;
    const a = el.hasAttribute('data-a') ? Number(el.getAttribute('data-a')) : 0, z = el.hasAttribute('data-z') ? Number(el.getAttribute('data-z')) : n - 1;
    if (!Number.isInteger(a) || a < 0 || a > n - 1) issues.push(`${tag}: data-a outside 0…${n - 1}`);
    if (!Number.isInteger(z) || z < a) issues.push(`${tag}: data-z before data-a`);
    if (el.hasAttribute('data-a')) changed.add(a);
    if (el.hasAttribute('data-z') && z + 1 < n) changed.add(z + 1);
    for (const part of (el.getAttribute('data-h') || '').split(',').filter(Boolean)) {
      const [from, to = from] = part.split('-').map(Number);
      if (!Number.isInteger(from) || from < 0 || from > n - 1 || !(to >= from)) issues.push(`${tag}: data-h "${part}" outside the frames`);
      changed.add(from);
    }
    for (const key of ['data-s', 'data-m', 'data-rot']) {
      if (!el.hasAttribute(key)) continue;
      for (const k of frameList(el.getAttribute(key))) {
        if (!Number.isInteger(k) || k < 0 || k > n - 1) issues.push(`${tag}: ${key} keyframe ${k} outside 0…${n - 1}`);
        changed.add(k);
      }
    }
  }
  for (let k = 0; k < n; k++) if (!changed.has(k)) issues.push(`frame ${k}: nothing in the picture changes`);

  // Visibility window of an element: the intersection of its own and its ancestors' windows.
  const windowOf = el => {
    let from = 0, to = n - 1, moving = false;
    for (let node = el; node && node.nodeType === 1; node = node.parentNode) {
      if (node.hasAttribute('data-a')) from = Math.max(from, Number(node.getAttribute('data-a')));
      if (node.hasAttribute('data-z')) to = Math.min(to, Number(node.getAttribute('data-z')));
      if (node.hasAttribute('data-m') || node.hasAttribute('data-rot')) moving = true;
    }
    return {from, to, moving};
  };
  const labels = [...doc.querySelectorAll('text')].filter(el => el.textContent.trim()).map(el => ({el, ...windowOf(el), ...textBox(el)})).filter(label => !label.moving);
  for (const label of labels) {
    if (label.left < -2 || label.right > scene.w + 2 || label.top < -2 || label.bottom > scene.h + 2) {
      issues.push(`text "${label.el.textContent}" leaves the ${scene.w}×${scene.h} picture (x ${label.left.toFixed(0)}…${label.right.toFixed(0)}, y ${label.top.toFixed(0)}…${label.bottom.toFixed(0)})`);
    }
  }
  for (let i = 0; i < labels.length; i++) {
    for (let j = i + 1; j < labels.length; j++) {
      const p = labels[i], q = labels[j];
      if (p.to < q.from || q.to < p.from) continue;
      const dx = Math.min(p.right, q.right) - Math.max(p.left, q.left), dy = Math.min(p.bottom, q.bottom) - Math.max(p.top, q.top);
      if (dx > 3 && dy > 3) issues.push(`texts overlap in frames ${Math.max(p.from, q.from)}…${Math.min(p.to, q.to)}: "${p.el.textContent}" and "${q.el.textContent}"`);
    }
  }
  return issues;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const {animationIds, buildAnimations} = await import('../web/anim/index.js');
  const {setLang} = await import('../web/i18n.js');
  const wanted = process.argv.slice(2), ids = wanted.length ? wanted : animationIds();
  let failed = 0;
  for (const lang of ['zh', 'en']) {
    setLang(lang, {persist: false, emit: false});
    for (const id of ids) {
      const scenes = buildAnimations(id);
      if (!scenes.length) { console.log(`${id}: no animation registered`); failed++; continue; }
      scenes.forEach((scene, i) => {
        const issues = lintScene(scene);
        console.log(`${id}${scenes.length > 1 ? `#${i + 1}` : ''} [${lang}] ${scene.captions.length} frames${issues.length ? '' : ' ok'}`);
        for (const issue of issues) { console.log(`  - ${issue}`); failed++; }
      });
    }
  }
  process.exitCode = failed ? 1 : 0;
}
