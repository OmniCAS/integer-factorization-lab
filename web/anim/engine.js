// Frame-based SVG animations for the algorithm pages.
//
// A scene is plain SVG whose elements carry timing attributes; the player only toggles classes
// and inline transforms per frame, and CSS transitions do the motion (see `.algo-anim` in
// style.css). Nothing is drawn imperatively, so a frame can be reached in any order.
//
//   data-a="k"            visible from frame k            (class an-on)
//   data-z="k"            visible up to and including k
//   data-h="2,5-7"        emphasised on these frames       (class an-hi)
//   data-s="3:hit;6:ok"   state class from that frame on   (class st-hit, later st-ok)
//   data-m="0:10,20;4:80,20"   translate keyframes (the element is drawn around the origin)
//   data-rot="0:0;3:240" data-o="cx,cy"   rotate keyframes about a centre
//
// Builders create a `Scene`, call `frame(zh, en)` once per step (it returns the frame index) and
// add elements that appear at that index. All numbers shown must come from the computation the
// builder runs; see web/anim/math.js for exact integer helpers.

import {escapeHTML} from '../lib.js';
import {tr, isEn} from '../i18n.js';

export {isEn};
export const esc = escapeHTML;
export const T = tr;

const r2 = value => Math.round(value * 100) / 100;
const pairs = value => (Array.isArray(value) ? value : Object.entries(value).map(([k, v]) => [Number(k), v])).slice().sort((p, q) => p[0] - q[0]);

/** Timing attributes for an element: {a, z, h, s, m, rot, origin}. */
export function timing(o = {}) {
  let out = '';
  if (o.a != null) out += ` data-a="${o.a}"`;
  if (o.z != null) out += ` data-z="${o.z}"`;
  if (o.h != null) out += ` data-h="${[].concat(o.h).map(x => (Array.isArray(x) ? `${x[0]}-${x[1]}` : x)).join(',')}"`;
  if (o.s) out += ` data-s="${pairs(o.s).map(([k, v]) => `${k}:${v}`).join(';')}"`;
  if (o.m) out += ` data-m="${pairs(o.m).map(([k, p]) => `${k}:${r2(p[0])},${r2(p[1])}`).join(';')}"`;
  if (o.rot) out += ` data-rot="${pairs(o.rot).map(([k, d]) => `${k}:${r2(d)}`).join(';')}" data-o="${(o.origin || [0, 0]).map(r2).join(',')}"`;
  return out;
}

const klass = (base, o) => `class="${base}${o.cls ? ` ${o.cls}` : ''}"`;

/* ---- primitives: every function returns an SVG string ---- */

/** Text. Classes: an-t (13px, default), an-s (11px muted), an-l (11px accent), an-m (12px mono),
 *  an-b (15px bold), an-xs (10px muted). `anchor`: middle (default), start, end. */
export const text = (x, y, str, o = {}) =>
  `<text x="${r2(x)}" y="${r2(y)}" class="${o.cls || 'an-t'}" text-anchor="${o.anchor || 'middle'}"${timing(o)}>${esc(str)}</text>`;

export const rect = (x, y, w, h, o = {}) =>
  `<rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${o.rx ?? 6}" ${klass('an-box', o)}${timing(o)}/>`;

/** A labelled box: title, optional second line. State classes (st-*) and an-hi restyle the rect. */
export const box = (x, y, w, h, title, sub = '', o = {}) =>
  `<g ${klass('an-g', o)}${timing(o)}><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${o.rx ?? 8}"/>`
  + `<text x="${r2(x + w / 2)}" y="${r2(sub ? y + h / 2 - 4 : y + h / 2 + 4.5)}" text-anchor="middle" class="an-t">${esc(title)}</text>`
  + (sub ? `<text x="${r2(x + w / 2)}" y="${r2(y + h / 2 + 13)}" text-anchor="middle" class="an-s">${esc(sub)}</text>` : '') + '</g>';

/** A small cell of an array, table or matrix (monospace label). */
export const cell = (x, y, w, h, label, o = {}) =>
  `<g ${klass('an-g an-cell', o)}${timing(o)}><rect x="${r2(x)}" y="${r2(y)}" width="${r2(w)}" height="${r2(h)}" rx="${o.rx ?? 4}"/>`
  + `<text x="${r2(x + w / 2)}" y="${r2(y + h / 2 + 4)}" text-anchor="middle" class="${o.tcls || 'an-m'}">${esc(label)}</text></g>`;

export const line = (x1, y1, x2, y2, o = {}) =>
  `<line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" ${klass(`an-line${o.draw ? ' an-draw' : ''}`, o)}${o.draw ? ' pathLength="1"' : ''}${timing(o)}/>`;

/** Arrow with an optional label above its midpoint. `draw: true` draws it in when it appears. */
export const arrow = (x1, y1, x2, y2, o = {}) =>
  `<g ${klass('an-arrow', o)}${timing(o)}><line x1="${r2(x1)}" y1="${r2(y1)}" x2="${r2(x2)}" y2="${r2(y2)}" class="an-line" marker-end="url(#an-arr)"/>`
  + (o.label ? `<text x="${r2((x1 + x2) / 2 + (o.dx || 0))}" y="${r2((y1 + y2) / 2 - 6 + (o.dy || 0))}" text-anchor="middle" class="an-l">${esc(o.label)}</text>` : '') + '</g>';

export const path = (d, o = {}) =>
  `<path d="${d}" fill="none" ${klass(`an-line${o.draw ? ' an-draw' : ''}`, o)}${o.draw ? ' pathLength="1"' : ''}${o.arrow ? ' marker-end="url(#an-arr)"' : ''}${timing(o)}/>`;

export const circle = (cx, cy, r, o = {}) =>
  `<circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}" ${klass('an-dot', o)}${timing(o)}/>`;

/** A graph node: circle with a centred label. */
export const node = (cx, cy, r, label, o = {}) =>
  `<g ${klass('an-g an-node', o)}${timing(o)}><circle cx="${r2(cx)}" cy="${r2(cy)}" r="${r2(r)}"/>`
  + `<text x="${r2(cx)}" y="${r2(cy + 4)}" text-anchor="middle" class="${o.tcls || 'an-m'}">${esc(label)}</text></g>`;

/** Something that moves: `inner` is drawn around (0, 0); `m` maps frame → [x, y]. */
export const mover = (inner, m, o = {}) => `<g ${klass('an-mover', o)}${timing({...o, m})}>${inner}</g>`;

/** A pointer that turns about `origin`; `rot` maps frame → degrees (0 = up, clockwise). */
export const hand = (cx, cy, length, rot, o = {}) =>
  `<g ${klass('an-hand', o)}${timing({...o, rot, origin: [cx, cy]})}><line x1="${r2(cx)}" y1="${r2(cy)}" x2="${r2(cx)}" y2="${r2(cy - length)}" class="an-line"/><circle cx="${r2(cx)}" cy="${r2(cy - length)}" r="5"/></g>`;

/** Text that changes: items = [[frame, string], …]; each is shown until the next one starts. */
export const seq = (x, y, items, o = {}) =>
  items.map(([a, str], i) => text(x, y, str, {...o, a, z: i + 1 < items.length ? items[i + 1][0] - 1 : o.z})).join('');

/** ✓ or ✗. */
export const mark = (x, y, ok, o = {}) => text(x, y, ok ? '✓' : '✗', {...o, cls: ok ? 'an-ok' : 'an-no'});

/** A table whose rows appear over time.
 *  cols: [{w, label, anchor?}], rows: [{cells: [...], a?, h?, s?, cls?}], rowH defaults to 22. */
export function table(x, y, cols, rows, o = {}) {
  const rowH = o.rowH || 22, width = cols.reduce((sum, c) => sum + c.w, 0);
  const xs = cols.reduce((list, c) => [...list, list[list.length - 1] + c.w], [x]);
  const at = (i, c) => (c.anchor === 'start' ? xs[i] + 6 : c.anchor === 'end' ? xs[i + 1] - 6 : xs[i] + c.w / 2);
  let out = `<g${timing(o)}>` + cols.map((c, i) => text(at(i, c), y + 12, c.label, {cls: 'an-s', anchor: c.anchor || 'middle'})).join('')
    + `<line x1="${r2(x)}" y1="${r2(y + 18)}" x2="${r2(x + width)}" y2="${r2(y + 18)}" class="an-rule"/></g>`;
  rows.forEach((row, n) => {
    const top = y + 22 + n * rowH;
    out += `<g ${klass('an-row', row)}${timing(row)}><rect x="${r2(x)}" y="${r2(top)}" width="${r2(width)}" height="${r2(rowH - 2)}" rx="4"/>`
      + row.cells.map((value, i) => `<text x="${r2(at(i, cols[i]))}" y="${r2(top + rowH / 2 + 3)}" text-anchor="${cols[i].anchor || 'middle'}" class="an-m">${esc(value)}</text>`).join('') + '</g>';
  });
  return out;
}

/* ---- scene ---- */

export class Scene {
  constructor(w = 680, h = 300) {
    this.w = w; this.h = h; this.parts = []; this.caps = [];
  }
  /** Start a new frame with its caption; returns the frame index. */
  frame(zh, en) { this.caps.push(tr(zh, en)); return this.caps.length - 1; }
  /** Index of the frame being built. */
  get k() { return this.caps.length - 1; }
  add(...parts) { this.parts.push(...parts.flat(Infinity).filter(Boolean)); return this; }
  /** `input`: one line naming the demo's input, shown above the picture. `title` and `lead`
   *  (a string or a list of paragraphs) introduce the scene when a page has several. */
  done({input = '', title = '', lead = ''} = {}) {
    return {w: this.w, h: this.h, svg: this.parts.join(''), captions: this.caps, input, title, lead: [].concat(lead).filter(Boolean)};
  }
}

/* ---- page markup and player ---- */

export function figureHTML(id, scene) {
  const n = scene.captions.length;
  const button = (key, label, title) => `<button type="button" class="button secondary stepper-btn" data-anim-${key} title="${esc(title)}" aria-label="${esc(title)}">${label}</button>`;
  return (scene.title ? `<h3 class="anim-title">${esc(scene.title)}</h3>` : '')
    + (scene.lead || []).map(paragraph => `<p class="anim-lead">${esc(paragraph)}</p>`).join('')
    + `<figure class="algo-diagram algo-anim" data-anim="${esc(id)}" data-frame="0">`
    + (scene.input ? `<p class="anim-input"><span>${esc(T('演示输入', 'Demo input'))}</span>${esc(scene.input)}</p>` : '')
    + `<svg viewBox="0 0 ${scene.w} ${scene.h}" role="img" aria-label="${esc(T('算法动画', 'Algorithm animation'))}"><defs><marker id="an-arr" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M0 1 L10 5 L0 9 z" fill="currentColor"/></marker></defs>${scene.svg}</svg>`
    + `<p class="anim-caption" data-anim-caption aria-live="polite">${esc(scene.captions[0] || '')}</p>`
    + `<div class="anim-bar">${button('play', `▶ ${esc(T('播放', 'Play'))}`, T('播放或暂停', 'Play or pause'))}${button('prev', '←', T('上一步', 'Previous step'))}${button('next', '→', T('下一步', 'Next step'))}`
    + `<input type="range" class="anim-seek" data-anim-seek min="0" max="${Math.max(0, n - 1)}" step="1" value="0" aria-label="${esc(T('动画进度', 'Animation progress'))}">`
    + `<span class="stepper-status" data-anim-status>1 / ${n}</span>`
    + `<button type="button" class="text-button" data-anim-speed title="${esc(T('切换速度', 'Change speed'))}">1×</button></div>`
    + `<details class="anim-steps"><summary>${esc(T('文字步骤', 'Steps as text'))}</summary><ol>${scene.captions.map((c, i) => `<li data-anim-step="${i}">${esc(c)}</li>`).join('')}</ol></details>`
    + '</figure>';
}

const keyframes = (value, parse) => value.split(';').map(part => { const cut = part.indexOf(':'); return [Number(part.slice(0, cut)), parse(part.slice(cut + 1))]; });
const latest = (frames, k) => { let found = null; for (const [at, value] of frames) { if (at <= k) found = value; else break; } return found; };

function parseItem(el) {
  const d = el.dataset, item = {el, a: d.a == null ? 0 : Number(d.a), z: d.z == null ? Infinity : Number(d.z), timed: d.a != null || d.z != null};
  if (d.h != null) item.h = d.h.split(',').map(part => part.split('-').map(Number)).map(([from, to = from]) => [from, to]);
  if (d.s) item.s = keyframes(d.s, String);
  if (d.m) item.m = keyframes(d.m, value => value.split(',').map(Number));
  if (d.rot) { item.rot = keyframes(d.rot, Number); el.style.transformOrigin = d.o.split(',').map(v => `${v}px`).join(' '); }
  return item;
}

/** Paint frame k of one parsed animation. */
function paint(items, k) {
  for (const item of items) {
    const {el} = item;
    if (item.timed) {
      const on = k >= item.a && k <= item.z;
      el.classList.toggle('an-on', on);
      el.classList.toggle('an-cur', on && k === item.a);
    }
    if (item.h) el.classList.toggle('an-hi', item.h.some(([from, to]) => k >= from && k <= to));
    if (item.s) {
      const state = latest(item.s, k), name = state ? `st-${state}` : '';
      if (item.state !== name) { if (item.state) el.classList.remove(item.state); if (name) el.classList.add(name); item.state = name; }
    }
    if (item.m) { const p = latest(item.m, k) || item.m[0][1]; el.style.transform = `translate(${p[0]}px, ${p[1]}px)`; }
    if (item.rot) el.style.transform = `rotate(${latest(item.rot, k) ?? item.rot[0][1]}deg)`;
  }
}

const SPEEDS = [1, 2, 0.5];
const STEP_MS = 1500;

/** Attach the player to every animation under `root`. Safe to call again after a re-render. */
export function bindAnimations(root) {
  root.querySelectorAll('[data-anim]').forEach(fig => {
    if (fig.dataset.animBound) return;
    fig.dataset.animBound = '1';
    const svg = fig.querySelector('svg');
    const items = [...svg.querySelectorAll('[data-a],[data-z],[data-h],[data-s],[data-m],[data-rot]')].map(parseItem);
    const steps = [...fig.querySelectorAll('[data-anim-step]')], n = steps.length;
    const caption = fig.querySelector('[data-anim-caption]'), status = fig.querySelector('[data-anim-status]');
    const seek = fig.querySelector('[data-anim-seek]'), playBtn = fig.querySelector('[data-anim-play]'), speedBtn = fig.querySelector('[data-anim-speed]');
    let k = 0, timer = null, speed = 0;
    const label = () => { playBtn.textContent = timer ? `⏸ ${T('暂停', 'Pause')}` : k >= n - 1 ? `↺ ${T('重播', 'Replay')}` : `▶ ${T('播放', 'Play')}`; };
    const show = () => {
      paint(items, k);
      fig.dataset.frame = String(k);
      caption.textContent = steps[k]?.textContent ?? '';
      status.textContent = `${k + 1} / ${n}`;
      seek.value = String(k);
      steps.forEach((li, i) => li.classList.toggle('current', i === k));
      label();
    };
    const stop = () => { if (timer) { clearInterval(timer); timer = null; } label(); };
    const go = to => { k = Math.max(0, Math.min(n - 1, to)); show(); };
    const tick = () => { if (!fig.isConnected || k >= n - 1) { stop(); return; } go(k + 1); if (k >= n - 1) stop(); };
    const start = () => { if (k >= n - 1) go(0); timer = setInterval(tick, STEP_MS / SPEEDS[speed]); label(); };
    playBtn.addEventListener('click', () => (timer ? stop() : start()));
    fig.querySelector('[data-anim-prev]').addEventListener('click', () => { stop(); go(k - 1); });
    fig.querySelector('[data-anim-next]').addEventListener('click', () => { stop(); go(k + 1); });
    seek.addEventListener('input', () => { stop(); go(Number(seek.value)); });
    speedBtn.addEventListener('click', () => {
      speed = (speed + 1) % SPEEDS.length;
      speedBtn.textContent = `${SPEEDS[speed]}×`;
      if (timer) { clearInterval(timer); timer = setInterval(tick, STEP_MS / SPEEDS[speed]); }
    });
    steps.forEach((li, i) => li.addEventListener('click', () => { stop(); go(i); }));
    show();
  });
}
