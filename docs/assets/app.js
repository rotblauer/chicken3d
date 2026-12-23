// Draws the gallery from catalog.js and runs the item sheet with its 3D viewer.

import { AISLES, ITEMS, SOURCES, REPO } from './catalog.js';
import { pictogram, mark, hen, egg, shack } from './icons.js';

const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const byId = new Map(ITEMS.map((it) => [it.id, it]));
const ready = ITEMS.filter((it) => it.status === 'ready');
const bench = ITEMS.filter((it) => it.status === 'prototype');
const roost = ITEMS.filter((it) => it.status === 'roost');
// Ready items and prototypes both have a model to show; ideas on the roost do not.
const modelled = (it) => (it.status === 'ready' || it.status === 'prototype') && !!it.model;
const fileUrl = (item, file, ext) => `models/${item.model.kit}/${file}.${ext}`;

// ---- page furniture ----------------------------------------------------------------------

$$('[data-mark]').forEach((el) => (el.innerHTML = mark()));
$$('[data-repo]').forEach((el) => (el.href = REPO));
$$('[data-issues]').forEach((el) => (el.href = `${REPO}/issues`));
$$('[data-license]').forEach((el) => (el.href = `${REPO}/blob/main/${el.dataset.license}`));
const counts = { all: ITEMS.length, ready: ready.length, bench: bench.length, roost: roost.length };
$$('[data-count]').forEach((el) => (el.textContent = counts[el.dataset.count]));

$('[data-hero]').innerHTML = `
  <svg class="pic hero-pic" viewBox="0 0 440 330">
    <circle class="f-yolk" cx="374" cy="56" r="30"/>
    <path class="thin" d="M374 8v10M374 94v10M326 56h10M412 56h10M340 22l7 7M401 83l7 7M408 22l-7 7M347 83l-7 7"/>
    <path class="thin" d="M34 118h32M24 131h24M22 196h18M392 150h30M402 163h20"/>
    <path class="hill" d="M10 312c18-44 110-70 210-70s192 26 210 70Z"/>
    ${shack(104, 44, 3.6)}
    ${hen(66, 236, 1.5)}
    ${hen(378, 244, 1.25, true)}
    ${egg(176, 286, 12, 14, 'f-paper')}${egg(210, 292, 12, -18, 'f-shell')}${egg(246, 287, 12, 8, 'f-tan')}
  </svg>`;

const aisleTag = (item) => `<span class="tag ${item.aisle}">${esc(AISLES[item.aisle].name)}</span>`;

function card(item) {
  const isReady = modelled(item);
  const flag = item.status === 'prototype' ? '<span class="flag">Prototype</span>' : '';
  const art = isReady
    ? `<img src="${fileUrl(item, item.id, 'png')}" alt="" loading="lazy" width="640" height="480">`
    : pictogram(item.icon || item.id);
  const chips = isReady && item.print
    ? `<p class="chips">${item.print.chips.map((c) => `<span>${esc(c)}</span>`).join('')}</p>`
    : '';
  return `
    <a class="card ${item.aisle} ${isReady ? 'is-ready' : ''}" href="#/${item.id}" data-aisle="${item.aisle}">
      <span class="art">${art}${flag}</span>
      <span class="body">
        ${aisleTag(item)}
        <span class="name">${esc(item.name)}</span>
        <span class="hook">${esc(item.hook)}</span>
        ${chips}
      </span>
    </a>`;
}

$('[data-grid="ready"]').innerHTML = ready.map(card).join('');
// The workbench only shows while something is on it.
$('[data-grid="bench"]').innerHTML = bench.map(card).join('');
$$('[data-bench]').forEach((el) => (el.hidden = !bench.length));
$('[data-grid="roost"]').innerHTML = roost.map(card).join('');

// Aisle filter for the ideas.
const filters = $('[data-filters]');
filters.innerHTML =
  `<button type="button" aria-pressed="true" data-aisle="">All ${roost.length}</button>` +
  Object.entries(AISLES)
    .map(([key, a]) => {
      const n = roost.filter((it) => it.aisle === key).length;
      return `<button type="button" aria-pressed="false" data-aisle="${key}" class="${key}">${esc(a.name)} <i>${n}</i></button>`;
    })
    .join('');
filters.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  $$('button', filters).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
  $$('[data-grid="roost"] .card').forEach((c) => (c.hidden = !!btn.dataset.aisle && c.dataset.aisle !== btn.dataset.aisle));
});

// Sources, numbered in the order they are listed.
const sourceKeys = Object.keys(SOURCES);
$('[data-sources]').innerHTML = sourceKeys
  .map((k) => `<li id="src-${k}">${esc(SOURCES[k].cite)} <a href="${SOURCES[k].url}" rel="noopener">${esc(SOURCES[k].url.replace('https://', ''))}</a></li>`)
  .join('');

// ---- the item sheet ----------------------------------------------------------------------

const dialog = $('#sheet');
const sheet = $('[data-sheet]');
let viewer = null;
let returnTo = '';

function refsHtml(item) {
  if (!item.refs?.length) return '';
  const links = item.refs
    .filter((k) => SOURCES[k])
    .map((k) => `<a href="${SOURCES[k].url}" rel="noopener" title="${esc(SOURCES[k].cite)}">[${sourceKeys.indexOf(k) + 1}]</a>`);
  return `<p class="refs">Sources ${links.join(' ')}</p>`;
}

function sheetHtml(item) {
  const m = modelled(item) ? item.model : null;
  const proto = item.status === 'prototype';
  const stage = m
    ? `<div class="stage ${item.aisle}">
         <div class="stage-view">
           <canvas tabindex="0" aria-label="3D view of ${esc(item.name)}. Drag to turn, scroll to zoom."></canvas>
           <p class="stage-note" data-note>Loading the model…</p>
         </div>
         <div class="stage-bar">
           ${m.views.length > 1 ? `<div class="seg" role="group" aria-label="Which part to show">${m.views.map((v, i) => `<button type="button" data-view="${i}" aria-pressed="${i === 0}">${esc(v.label)}</button>`).join('')}</div>` : ''}
           <div class="seg">
             <button type="button" data-act="bed" aria-pressed="false" title="Show the 256 mm build plate for scale">Bed</button>
             <button type="button" data-act="lines" aria-pressed="true" title="Show layer lines">Layers</button>
             <button type="button" data-act="reset" title="Back to the front view">Reset</button>
           </div>
         </div>
       </div>`
    : `<div class="stage flat ${item.aisle}">${pictogram(item.icon || item.id, item.name)}</div>`;

  const proof = item.proof?.length
    ? `<h3>Checked in the model</h3><dl class="proof">${item.proof.map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`
    : '';
  const print = item.print
    ? `<h3>Printing it</h3><p>${esc(item.print.notes)}</p>`
    : '';
  const care = item.care?.length
    ? `<h3>Safety notes</h3><ul class="care">${item.care.map((c) => `<li>${esc(c)}</li>`).join('')}</ul>`
    : '';
  const notice = item.notice ? `<p class="notice"><b>${proto ? 'Prototype.' : 'Heads up.'}</b> ${esc(item.notice)}</p>` : '';
  const clip = m && item.video
    ? `<h3>${esc(item.video.title)}</h3>
       <video class="clip" controls muted playsinline preload="none" width="1280" height="720"
              poster="${fileUrl(item, item.video.file, 'jpg')}" aria-label="${esc(item.video.alt)}">
         <source src="${fileUrl(item, item.video.file, 'mp4')}" type="video/mp4">
       </video>
       <p class="terms">${esc(item.video.note)}</p>`
    : '';
  const issueUrl = (a) => `${REPO}/issues/new?title=${encodeURIComponent(a.issueTitle)}&body=${encodeURIComponent(a.issueBody)}`;
  const ask = item.ask
    ? `<h3>${esc(item.ask.title)}</h3>
       <div class="ask-box">
         <p>${esc(item.ask.lead)}</p>
         <ol>${item.ask.questions.map((q) => `<li>${esc(q)}</li>`).join('')}</ol>
         <p><a class="btn small" rel="noopener" href="${issueUrl(item.ask)}">${esc(item.ask.button)}</a></p>
         <p class="terms">${esc(item.ask.foot)}</p>
       </div>`
    : '';
  const downloads = m
    ? `<h3>Files</h3>
       <ul class="files">
         ${m.parts.map((p) => `<li><span>${esc(p.name)}${p.qty > 1 ? ` <i>×${p.qty}</i>` : ''}</span>
            <a href="${fileUrl(item, p.file, 'stl')}" download>STL</a>
            <a href="${fileUrl(item, p.file, 'step')}" download>STEP</a></li>`).join('')}
         ${m.threeMf.map((f) => `<li><span>${esc(f.label)}</span><a href="${fileUrl(item, f.file, '3mf')}" download>3MF</a></li>`).join('')}
       </ul>
       ${proto ? '<p class="terms">These are a prototype’s files. Read its safety notes before you print, and have someone qualified check it before it is used.</p>' : ''}
       <p class="terms">Free to print, share and change with credit to CatShack Chickens (<a href="${REPO}/blob/main/LICENSE-CC-BY-4.0" rel="noopener">CC BY 4.0</a>).</p>`
    : `<p class="ask"><a class="btn small" href="${REPO}/issues/new?title=${encodeURIComponent('Build next: ' + item.name)}" rel="noopener">Ask for this one next</a></p>`;

  return `
    ${stage}
    <div class="copy">
      <p class="kicker">${aisleTag(item)}<span class="state">${proto ? 'Prototype, not ready' : m ? 'Ready to print' : 'On the roost'}</span></p>
      <h2 id="sheet-title">${esc(item.name)}</h2>
      <p class="hook">${esc(item.hook)}</p>
      ${notice}
      <p>${esc(item.what)}</p>
      ${clip}
      <h3>${esc(item.whyLabel || 'Why')}</h3>
      <p>${esc(item.why)}</p>
      ${refsHtml(item)}
      ${proof}
      ${print}
      ${care}
      ${ask}
      ${downloads}
    </div>`;
}

async function showView(item, index) {
  const note = $('[data-note]', sheet);
  const view = item.model.views[index];
  note.hidden = false;
  note.textContent = 'Loading the model…';
  try {
    const { StlViewer } = await import('./viewer.js');
    if (!viewer) viewer = new StlViewer($('canvas', sheet));
    const info = await viewer.show(
      view.parts.map((p) => ({ url: fileUrl(item, p.file, 'stl'), color: p.color })),
      { look: view.look },
    );
    if (!info) return;
    const [x, y, z] = info.size.map((v) => (v >= 100 ? Math.round(v) : Math.round(v * 10) / 10));
    note.textContent = `${x} × ${y} × ${z} mm`;
  } catch (err) {
    note.textContent = 'The 3D view could not start here. The print files below still download.';
    console.error(err);
  }
}

function openSheet(item) {
  closeViewer();
  sheet.innerHTML = sheetHtml(item);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  sheet.scrollTop = 0;
  if (modelled(item)) showView(item, 0);
}

function closeViewer() {
  if (viewer) viewer.dispose();
  viewer = null;
}

sheet.addEventListener('click', (e) => {
  const btn = e.target.closest('button');
  if (!btn) return;
  const item = byId.get(location.hash.slice(2));
  if (btn.dataset.view !== undefined && item) {
    $$('[data-view]', sheet).forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    showView(item, +btn.dataset.view);
  } else if (btn.dataset.act === 'reset') {
    viewer?.reset();
  } else if (btn.dataset.act && viewer) {
    const on = btn.getAttribute('aria-pressed') !== 'true';
    btn.setAttribute('aria-pressed', String(on));
    if (btn.dataset.act === 'bed') viewer.setBed(on);
    if (btn.dataset.act === 'lines') viewer.setLines(on);
  }
});

function route() {
  const item = location.hash.startsWith('#/') ? byId.get(location.hash.slice(2)) : null;
  if (item) {
    openSheet(item);
  } else if (dialog.open) {
    dialog.close();
  }
}

dialog.addEventListener('close', () => {
  closeViewer();
  sheet.innerHTML = '';
  if (location.hash.startsWith('#/')) history.replaceState(null, '', returnTo || location.pathname + location.search);
});
dialog.addEventListener('click', (e) => {
  if (e.target === dialog || e.target.closest('[data-close]')) dialog.close();
});
document.addEventListener('click', (e) => {
  const link = e.target.closest('a.card');
  if (link) returnTo = link.closest('section') ? `#${link.closest('section').id}` : '';
});
addEventListener('hashchange', route);
route();
