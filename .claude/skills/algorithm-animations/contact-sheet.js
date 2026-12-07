// Contact sheet for checking animations in the browser. Inspection only: run it in the page
// (browser JavaScript tool) on the dev server, after `node scripts/build.mjs` and a reload.
//
//   await sheet(['ecm', 'pollard-rho'], [0, 3, -1], 2)   // ids, frames (negative = from the end), columns
//   await sheet(['fermat'])                              // first, middle and last frame
//   sheetScroll(600)                                     // scroll the sheet before the next screenshot
//
// Each tile is the real figure markup with the real player, moved to the given frame, with
// transitions switched off so a screenshot never catches a half-finished fade. Reload to remove it.

window.sheet = async (ids, frames, cols = 2) => {
  const m = await import('/anim/index.js?v=' + Date.now());
  document.getElementById('dbg-sheet')?.remove();
  document.getElementById('dbg-notrans')?.remove();
  document.head.insertAdjacentHTML('beforeend', '<style id="dbg-notrans">'
    + '.algo-anim svg *{transition:none!important}'
    + '#dbg-sheet{position:fixed;inset:0;z-index:9999;background:var(--surface);overflow:auto;display:grid;'
    + `grid-template-columns:repeat(${cols},1fr);gap:2px;padding:2px;align-content:start}`
    + '#dbg-sheet .algo-anim{margin:0;padding:2px;border:1px solid var(--line)}'
    + '#dbg-sheet .anim-bar,#dbg-sheet .anim-steps,#dbg-sheet .anim-input,#dbg-sheet .anim-title,#dbg-sheet .anim-lead,#dbg-sheet .anim-caption{display:none}'
    + '#dbg-sheet .tag{font:10px monospace;color:var(--muted);position:absolute}'
    + '#dbg-sheet>div{position:relative}</style>');
  const sheetBox = document.createElement('div');
  sheetBox.id = 'dbg-sheet';
  document.body.append(sheetBox);
  const summary = [];
  for (const id of ids) {
    m.buildAnimations(id).forEach((scene, sceneIndex) => {
      const n = scene.captions.length;
      for (const k of frames || [0, Math.floor((n - 1) / 2), n - 1]) {
        const frame = k < 0 ? n + k : Math.min(k, n - 1);
        const tile = document.createElement('div');
        tile.innerHTML = `<div class="tag">${id}#${sceneIndex + 1} f${frame}/${n - 1}</div>` + m.animationHTML(id);
        tile.querySelectorAll('[data-anim]').forEach((figure, i) => { if (i !== sceneIndex) figure.remove(); });
        sheetBox.append(tile);
        m.bindAnimations(tile);
        const seek = tile.querySelector('[data-anim-seek]');
        seek.value = String(frame);
        seek.dispatchEvent(new Event('input', {bubbles: true}));
      }
      summary.push(`${id}#${sceneIndex + 1}:${n}`);
    });
  }
  return summary.join(' ');
};

window.sheetScroll = y => { document.getElementById('dbg-sheet').scrollTop = y; return y; };
