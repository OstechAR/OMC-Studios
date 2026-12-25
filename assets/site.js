/* OMC Studio — site engine.
   Builds the site bar, the footer and every detailed section from
   content.js. Changing what the site says never needs an edit here. */
(() => {
'use strict';

const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = (sel, root = document) => root.querySelector(sel);
const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

const C = window.OMC;
if (!C) {
  const main = $('main');
  if (main) main.innerHTML = '<div class="wrap notice"><h1>The site’s content file didn’t load.</h1><p class="lede">Check the last edit to <code>content.js</code>. The usual cause is a missing comma between entries, or a missing quote mark or bracket.</p></div>';
  return;
}
const S = C.studio || {};
const HOUSES = C.houses || [];
const GATES = C.gates || [];
const WORK = C.work || [];
const house = (id) => HOUSES.find((h) => h.id === id);
const PAGE = document.body.dataset.page || '';

/* The mark: a frame holding three bars, one per house. */
const MARK = '<svg class="mark" viewBox="0 0 32 24" aria-hidden="true"><rect x="1" y="1" width="30" height="22" rx="4" fill="none" stroke="currentColor" stroke-width="2"/><rect x="7" y="10" width="4" height="8" rx="1" class="m-visual"/><rect x="14" y="6" width="4" height="12" rx="1" class="m-sound"/><rect x="21" y="12" width="4" height="6" rx="1" class="m-interactive"/></svg>';

/* Simple line icons, one per house. */
const ICONS = {
  visual: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><path d="M12 9v6M9 12h6"/></svg>',
  sound: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10v4M8 7v10M12 4v16M16 8v8M20 11v2"/></svg>',
  interactive: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4l13 7-6 2-2 6z"/></svg>',
  office: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 4h14v16H5zM9 9h6M9 13h6"/></svg>',
};
const LEADS = { office: 'Studio office', you: 'You, with the studio office', visual: (house('visual') || {}).name || 'Visual', sound: (house('sound') || {}).name || 'Sound', interactive: (house('interactive') || {}).name || 'Interactive' };

/* ---------- Site bar and footer ---------- */
const NAV = [
  ...HOUSES.map((h) => ({ href: h.id + '.html', label: h.name.replace(/^OMC\s+/, ''), page: h.id })),
  { href: 'work.html', label: 'Work', page: 'work' },
  { href: 'process.html', label: 'Process', page: 'process' },
  { href: 'about.html', label: 'About', page: 'about' },
];
const brand = `<a class="brand" href="index.html" aria-label="${esc(S.name)}, home">${MARK}<b>${esc(S.name)}</b></a>`;

const bar = $('[data-bar]');
if (bar) {
  bar.innerHTML = `<div class="wrap bar-inner">
    ${brand}
    <nav class="site-nav" aria-label="Site">
      ${NAV.map((n) => `<a href="${n.href}"${n.page === PAGE ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('')}
    </nav>
    <a class="btn primary small" href="start.html">Start a project</a>
  </div>
  <nav class="wrap subnav site-nav" aria-label="Site, small screens">
    ${NAV.map((n) => `<a href="${n.href}"${n.page === PAGE ? ' aria-current="page"' : ''}>${esc(n.label)}</a>`).join('')}
  </nav>`;
}
const foot = $('[data-foot]');
if (foot) {
  foot.innerHTML = `<div class="wrap foot-inner">
    <div>
      ${brand}
      <p>${esc(S.name)} is the production arm of ${esc(S.parent)}. ${esc(S.base || '')}</p>
      <p><a href="mailto:${esc(S.email)}">${esc(S.email)}</a></p>
    </div>
    <nav aria-label="Houses"><h2>Houses</h2>${HOUSES.map((h) => `<a href="${h.id}.html">${esc(h.name)}</a>`).join('')}</nav>
    <nav aria-label="Studio"><h2>Studio</h2>
      <a href="work.html">Work</a><a href="process.html">Process</a><a href="about.html">About</a><a href="start.html">Start a project</a>
    </nav>
    <p class="small-print">This site sets no cookies and uses no trackers. Videos load from YouTube only when you press play. © ${new Date().getFullYear()} ${esc(S.parent)}.</p>
  </div>`;
}
for (const el of $$('[data-icon]')) el.innerHTML = ICONS[el.dataset.icon] || '';
for (const el of $$('[data-email]')) { el.textContent = S.email; if (el.tagName === 'A') el.href = 'mailto:' + S.email; }

/* ---------- Pieces of pages ---------- */
function houseCards() {
  return `<div class="houses">${HOUSES.map((h) => `<a class="house h-${esc(h.id)}" href="${esc(h.id)}.html">
    <span class="icon">${ICONS[h.id] || ''}</span>
    <span class="label">${esc(h.kind)}</span>
    <h3>${esc(h.name)}</h3>
    <p>${esc(h.line)}</p>
    <span class="go">See what ${esc(h.name)} makes</span>
  </a>`).join('')}</div>`;
}

function serviceMenu() {
  return `<div class="menu">${HOUSES.map((h) => `<div class="menu-col h-${esc(h.id)}">
    <h3><span class="dot"></span>${esc(h.name)}</h3>
    <ul>${(h.services || []).map((s) => `<li><a href="${esc(h.id)}.html#${slug(s.title)}">${esc(s.title)}</a></li>`).join('')}</ul>
  </div>`).join('')}</div>`;
}

const slug = (t) => String(t).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');

function standardsGrid(list) {
  return `<dl class="specs">${(list || []).map(([k, v]) => `<div><dt>${esc(k)}</dt><dd>${esc(v)}</dd></div>`).join('')}</dl>`;
}

function faqList(list) {
  return `<div class="faqs">${(list || []).map(([q, a]) => `<details><summary>${esc(q)}</summary><p>${esc(a)}</p></details>`).join('')}</div>`;
}

/* The gates, as a numbered strip. Gates the client signs are marked. */
function gateStrip(full) {
  return `<ol class="gates${full ? ' full' : ''}">${GATES.map((g, i) => `<li class="gate${g.client ? ' signs' : ''} lead-${esc(g.lead)}">
    <span class="n">${String(i + 1).padStart(2, '0')}</span>
    <span class="body"><b>${esc(g.name)}</b>${full ? `<span class="text">${esc(g.text)}</span>` : ''}</span>
    ${full ? `<span class="lead">${esc(LEADS[g.lead] || '')}</span>` : ''}
    ${g.client ? '<span class="sign">You sign</span>' : ''}
  </li>`).join('')}</ol>`;
}

/* The few gates the client signs, as a short row. */
function signRow() {
  return `<ol class="signs-row">${GATES.filter((g) => g.client).map((g, i) => `<li>
    <span class="n">${String(i + 1).padStart(2, '0')}</span>
    <b>${esc(g.name)}</b>
    <span class="text">${esc(g.text)}</span>
  </li>`).join('')}</ol>`;
}

/* ---------- Work ---------- */
const PLAY = '<span class="play" aria-hidden="true"><svg viewBox="0 0 24 24" width="24" height="24"><path d="M8 5.5v13l11-6.5z" fill="currentColor"/></svg></span>';

function workPicture(w) {
  const cls = 'frame' + (w.wide ? ' wide' : '');
  if (w.youtube && w.img) {
    return `<div class="${cls}"><button type="button" data-play="${esc(w.youtube)}" data-title="${esc(w.title)}" aria-label="Play: ${esc(w.title)}${w.length ? ', ' + esc(w.length) : ''}">
      <img src="assets/work/${esc(w.img)}" alt="" loading="lazy" decoding="async">${PLAY}${w.length ? `<span class="len">${esc(w.length)}</span>` : ''}</button></div>`;
  }
  if (w.video && w.img) {
    return `<div class="${cls}"><button type="button" data-video="assets/work/${esc(w.video)}" data-poster="assets/work/${esc(w.img)}" data-title="${esc(w.title)}" aria-label="Play: ${esc(w.title)}${w.length ? ', ' + esc(w.length) : ''}">
      <img src="assets/work/${esc(w.img)}" alt="" loading="lazy" decoding="async">${PLAY}${w.length ? `<span class="len">${esc(w.length)}</span>` : ''}</button></div>`;
  }
  if (w.url && w.img) {
    return `<a class="${cls} live" href="${esc(w.url)}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
      <img src="assets/work/${esc(w.img)}" alt="" loading="lazy" decoding="async"><span class="open">Opens live</span></a>`;
  }
  const p = w.poster || {};
  return `<a class="${cls} poster" href="${esc(w.url || '#')}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true">
    <span class="fig">${esc(p.fig || '')}</span><span class="line">${esc(p.line || '')}</span><span class="open">Opens live</span></a>`;
}

function workCard(w) {
  const tags = (w.houses || []).map((id) => house(id)).filter(Boolean)
    .map((h) => `<span class="tag h-${esc(h.id)}"><span class="dot"></span>${esc(h.name)}</span>`).join('');
  const link = w.url
    ? `<a class="text-link" href="${esc(w.url)}" target="_blank" rel="noopener">Open it</a>`
    : w.youtube ? `<a class="text-link" href="https://www.youtube.com/watch?v=${esc(w.youtube)}" target="_blank" rel="noopener">Watch on YouTube</a>` : '';
  return `<article class="work${w.wide ? ' wide' : ''}">
    ${workPicture(w)}
    <div class="work-text">
      <p class="label">${esc(w.kind)}${w.brand ? ' · for ' + esc(w.brand) : ''}</p>
      <h3>${esc(w.title)}</h3>
      <p class="did">${esc(w.did || '')}</p>
      <div class="tags">${tags}${w.status ? `<span class="tag state">${esc(w.status)}</span>` : ''}</div>
      ${link}
    </div>
  </article>`;
}

function workGrid(list) {
  const wide = list.filter((w) => w.wide);
  const tall = list.filter((w) => !w.wide);
  return `${wide.length ? `<div class="work-grid wide">${wide.map(workCard).join('')}</div>` : ''}
    ${tall.length ? `<div class="work-grid tall">${tall.map(workCard).join('')}</div>` : ''}
    ${list.length ? '' : '<p class="empty">Nothing to show here yet.</p>'}`;
}

const workState = { show: 'all' };
function renderWork(slot) {
  const on = workState.show;
  const list = WORK.filter((w) => on === 'all' || (w.houses || []).includes(on));
  const chips = [['all', 'All work'], ...HOUSES.filter((h) => WORK.some((w) => (w.houses || []).includes(h.id))).map((h) => [h.id, h.name])]
    .map(([k, label]) => `<button type="button" data-show="${esc(k)}" aria-pressed="${k === on}">${esc(label)}</button>`).join('');
  slot.innerHTML = `<div class="filters" role="group" aria-label="Show work by house">${chips}</div>${workGrid(list)}`;
  // The first row is on screen as the page opens: fetch it straight away, not lazily.
  $$('img[loading="lazy"]', slot).slice(0, 3).forEach((img, i) => { img.loading = 'eager'; if (!i) img.fetchPriority = 'high'; });
}

/* ---------- A house page ---------- */
function renderHouse(slot, h) {
  const all = WORK.filter((w) => (w.houses || []).includes(h.id));
  const mine = [...all.filter((w) => w.wide).slice(0, h.id === 'interactive' ? 6 : 3), ...all.filter((w) => !w.wide).slice(0, 3)];
  slot.innerHTML = `
  ${mine.length ? `<section class="section">
    <div class="section-head row"><div><p class="label">${mine.some((w) => w.status) ? 'Shipped and in development' : 'Shipped work'}</p><h2>Made by ${esc(h.name)}</h2></div><a class="text-link" href="work.html">All work</a></div>
    ${workGrid(mine)}
  </section>` : ''}

  <section class="section">
    <div class="split">
      <div class="section-head"><p class="label">What you can commission</p><h2>What ${esc(h.name)} makes</h2>
        <div class="actions"><a class="btn primary" href="start.html?house=${esc(h.id)}">Write a brief</a></div></div>
      <ul class="makes">${(h.services || []).map((s) => `<li><a href="#${slug(s.title)}">${esc(s.title)}</a></li>`).join('')}</ul>
    </div>
  </section>

  <details class="spec" id="specification">
    <summary><span><b>Full specification</b><span class="sub">What you receive, how the work is checked, technical standards and questions</span></span></summary>

    <section class="section">
      <div class="section-head"><p class="label">Services</p><h2>What you receive</h2></div>
      <div class="services">${(h.services || []).map((s, i) => `<article class="service" id="${slug(s.title)}">
        <span class="n">${String(i + 1).padStart(2, '0')}</span>
        <div><h3>${esc(s.title)}</h3><p>${esc(s.text)}</p></div>
        <div class="get"><p class="label">You receive</p><ul>${(s.get || []).map((g) => `<li>${esc(g)}</li>`).join('')}</ul></div>
      </article>`).join('')}</div>
    </section>

    <section class="section">
      <div class="split">
        <div class="section-head"><p class="label">Checks</p><h2>How the work is checked</h2>
          <p class="lede">Each of these is a point where the work stops until it passes. <a href="process.html">How a job runs</a>.</p></div>
        <ol class="method">${(h.method || []).map(([t, d]) => `<li><b>${esc(t)}</b><span>${esc(d)}</span></li>`).join('')}</ol>
      </div>
    </section>

    <section class="section">
      <div class="split">
        <div class="section-head"><p class="label">Standards</p><h2>Technical standards</h2></div>
        ${standardsGrid(h.standards)}
      </div>
    </section>

    <section class="section">
      <div class="split">
        <div class="section-head"><p class="label">Before you write to us</p><h2>What we need from you</h2>
          <p class="lede">You don’t need all of it to start.</p></div>
        <ul class="checks">${(h.needs || []).map((n) => `<li>${esc(n)}</li>`).join('')}</ul>
      </div>
    </section>

    <section class="section">
      <div class="split">
        <div class="section-head"><p class="label">Questions</p><h2>Asked about ${esc(h.name)}</h2></div>
        ${faqList(h.faqs)}
      </div>
    </section>
  </details>`;
}

/* ---------- The brief form ---------- */
function renderBrief(slot) {
  const B = C.brief || {};
  const pre = new URLSearchParams(location.search).get('house');
  const opts = (list) => ['<option value="">Choose one</option>', ...(list || []).map((o) => `<option>${esc(o)}</option>`)].join('');
  slot.innerHTML = `<form class="brief" novalidate>
    <fieldset>
      <legend>Which houses do you need?</legend>
      <p class="hint">Pick any that apply. If you’re not sure, leave it and describe the piece.</p>
      <div class="picks">${HOUSES.map((h) => `<label class="pick h-${esc(h.id)}"><input type="checkbox" name="house" value="${esc(h.name)}"${pre === h.id ? ' checked' : ''}>
        <span><b>${esc(h.name)}</b><span>${esc(h.kind)}</span></span></label>`).join('')}</div>
    </fieldset>

    <fieldset>
      <legend>The piece</legend>
      <div class="fields">
        <label>What kind of piece is it?<select name="kind">${opts(B.kinds)}</select></label>
        <label>How long?<select name="length">${opts(B.lengths)}</select></label>
        <label>Where will it be shown?<select name="place">${opts(B.places)}</select></label>
        <label>When do you need it?<input type="text" name="deadline" placeholder="A date, or “no fixed date”" autocomplete="off"></label>
      </div>
      <label>What does it have to explain, show or do?
        <textarea name="what" rows="5" placeholder="A sentence or two is enough to start." required></textarea></label>
      <label><span>References <span class="opt">optional</span></span>
        <textarea name="refs" rows="3" placeholder="Links to pieces with the look, sound or feel you have in mind."></textarea></label>
      <label><span>Budget <span class="opt">optional</span></span>
        <input type="text" name="budget" placeholder="A range helps us propose something that fits." autocomplete="off"></label>
    </fieldset>

    <fieldset>
      <legend>You</legend>
      <div class="fields">
        <label>Your name<input type="text" name="name" autocomplete="name" required></label>
        <label><span>Organisation <span class="opt">optional</span></span><input type="text" name="org" autocomplete="organization"></label>
      </div>
      <p class="hint">Your reply address is whichever email account you send the brief from.</p>
    </fieldset>

    <div class="send">
      <p class="error" role="alert" hidden></p>
      <div class="actions">
        <button type="submit" class="btn primary">Open the brief in your email</button>
        <button type="button" class="btn" data-copy>Copy the brief</button>
      </div>
      <p class="hint">Nothing you type here is sent or stored by this site. The button opens a draft in your own email app, addressed to <a href="mailto:${esc(S.email)}">${esc(S.email)}</a>. If nothing opens, copy the brief and paste it into an email.</p>
      <p class="done" role="status" aria-live="polite"></p>
    </div>
  </form>`;

  const form = $('form', slot);
  // namedItem, not elements[n]: a field called "length" would otherwise read the collection's own length.
  const val = (n) => { const f = form.elements.namedItem(n); return f ? String(f.value || '').trim() : ''; };
  const compose = () => {
    const houses = $$('input[name=house]:checked', form).map((i) => i.value);
    const rows = [
      ['Houses', houses.join(', ')], ['Kind of piece', val('kind')], ['Length', val('length')],
      ['Where it will be shown', val('place')], ['Needed by', val('deadline')], ['Budget', val('budget')],
    ].filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`);
    return [
      `Project brief for ${S.name}`, '',
      `From: ${val('name')}${val('org') ? ', ' + val('org') : ''}`, '',
      ...rows, '',
      'What it has to explain, show or do:', val('what'),
      ...(val('refs') ? ['', 'References:', val('refs')] : []),
    ].join('\n');
  };
  const check = () => {
    const error = $('.error', form);
    const missing = [['what', 'what the piece has to do'], ['name', 'your name']].filter(([n]) => !val(n));
    error.hidden = !missing.length;
    if (missing.length) {
      error.textContent = 'Please add ' + missing.map(([, t]) => t).join(' and ') + '.';
      form.elements[missing[0][0]].focus();
    }
    return !missing.length;
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    if (!check()) return;
    const subject = `Project brief${val('org') ? ': ' + val('org') : val('name') ? ': ' + val('name') : ''}`;
    location.href = `mailto:${S.email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(compose())}`;
    $('.done', form).textContent = 'A draft should have opened in your email app. Send it from there.';
  });
  $('[data-copy]', form).addEventListener('click', async () => {
    if (!check()) return;
    const text = `To: ${S.email}\n\n${compose()}`;
    let ok = false;
    try { await navigator.clipboard.writeText(text); ok = true; } catch (e) {
      const ta = document.createElement('textarea');
      ta.value = text; document.body.appendChild(ta); ta.select();
      try { ok = document.execCommand('copy'); } catch (e2) { /* copying is unavailable */ }
      ta.remove();
    }
    $('.done', form).textContent = ok ? `Copied. Paste it into an email to ${S.email}.` : `Copying isn’t available here. Email ${S.email} directly.`;
  });
}

/* ---------- Fill the page ---------- */
const renderers = {
  houses: (el) => { el.innerHTML = houseCards(); },
  menu: (el) => { el.innerHTML = serviceMenu(); },
  standards: (el) => { el.innerHTML = standardsGrid(C.standards).replace('class="specs"', 'class="specs big"'); },
  gates: (el) => { el.innerHTML = gateStrip(el.dataset.full != null); },
  faqs: (el) => { el.innerHTML = faqList(C.faqs); },
  'work-all': renderWork,
  'work-top': (el) => { el.innerHTML = workGrid(WORK.filter((w) => w.wide && w.youtube).slice(0, 3)); },
  house: (el) => { const h = house(el.dataset.house); if (h) renderHouse(el, h); },
  'house-status': (el) => { const h = house(el.dataset.house); if (h) el.textContent = h.status || ''; },
  brief: renderBrief,
  'sign-row': (el) => { el.innerHTML = signRow(); },
  signs: (el) => { el.textContent = String(GATES.filter((g) => g.client).length); },
  'gate-count': (el) => { el.textContent = String(GATES.length); },
};
for (const el of $$('[data-render]')) {
  const fn = renderers[el.dataset.render];
  if (fn) fn(el);
}

// Sections are built after the page loads, and some sit inside a closed "Full
// specification" block, so a link to one (visual.html#short-form-series) has to be
// followed by hand: open whatever encloses it, then scroll to it.
const follow = () => {
  if (location.hash.length < 2) return;
  let target = null;
  try { target = document.getElementById(decodeURIComponent(location.hash.slice(1))); } catch (e) { target = null; }
  if (!target) return;
  for (let d = target.closest('details'); d; d = d.parentElement && d.parentElement.closest('details')) d.open = true;
  target.scrollIntoView();
};
follow();
window.addEventListener('hashchange', follow);

/* ---------- The reel: 3D sections driven by scroll (assets/stage.js) ----------
   The captions are ordinary page content. Only when the browser can draw 3D,
   and the visitor has not asked for reduced motion, do they become a pinned stage. */
const stages = $$('[data-stage]');
if (stages.length) {
  let can = false;
  try { can = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { can = false; }
  const calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  if (can && !calm) {
    for (const s of stages) { s.classList.add('is-live'); s.style.setProperty('--beats', $$('[data-beat]', s).length); }
    // The 3D library is the heaviest file on the site. Fetch it only once the page
    // itself has finished loading, and only when a reel is within one screen of view.
    let started = false;
    const start = () => {
      if (started) return;
      started = true;
      import('./stage.js')
        .then((m) => Promise.all(stages.map((s) => m.mount(s))))
        .catch(() => { for (const s of stages) s.classList.remove('is-live'); });
    };
    const watch = () => {
      if (!('IntersectionObserver' in window)) { start(); return; }
      const near = new IntersectionObserver((entries) => {
        if (entries.some((en) => en.isIntersecting)) { near.disconnect(); start(); }
      }, { rootMargin: '100% 0px' });
      for (const s of stages) near.observe(s);
    };
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(watch, { timeout: 1500 }) : setTimeout(watch, 200));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
  }
}

/* ---------- The city: a second stage, on which a city is built by scrolling (assets/city.js) ----------
   Set up like the reel: the captions and a still picture are ordinary page content,
   and only become a pinned 3D stage when the browser can draw one and motion is welcome. */
const cities = $$('[data-city]');
if (cities.length && 'IntersectionObserver' in window) {
  let can = false;
  try { can = !!document.createElement('canvas').getContext('webgl2'); } catch (e) { can = false; }
  if (can && !(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches)) {
    for (const c of cities) { c.classList.add('is-live'); c.style.setProperty('--beats', $$('[data-beat]', c).length); }
    const near = new IntersectionObserver((entries) => {
      for (const en of entries) {
        if (!en.isIntersecting) continue;
        near.unobserve(en.target);
        import('./city.js').then((m) => m.mount(en.target)).catch(() => en.target.classList.remove('is-live'));
      }
    }, { rootMargin: '100% 0px' });
    const watch = () => { for (const c of cities) near.observe(c); };
    const idle = () => (window.requestIdleCallback ? requestIdleCallback(watch, { timeout: 1500 }) : setTimeout(watch, 200));
    if (document.readyState === 'complete') idle(); else window.addEventListener('load', idle, { once: true });
  }
}

/* ---------- The slate on the home page: three meters and a running timecode ---------- */
const slate = $('[data-slate]');
if (slate) {
  const meters = $$('.meter', slate).map((m) => {
    m.innerHTML = Array.from({ length: 24 }, () => '<i></i>').join('');
    return { cells: $$('i', m), level: 8 + Math.random() * 8, peak: 0 };
  });
  const tc = $('[data-timecode]', slate);
  let frame = 18 * 24 + 12;
  const draw = () => {
    for (const m of meters) {
      m.level = Math.max(3, Math.min(22, m.level + (Math.random() - 0.5) * 7));
      m.peak = Math.max(m.peak - 0.4, m.level);
      m.cells.forEach((c, i) => { const cls = i < m.level ? 'on' : i === Math.round(m.peak) ? 'peak' : ''; if (c.className !== cls) c.className = cls; });
    }
    if (tc) {
      const f = frame % 24, s = Math.floor(frame / 24) % 60, mm = Math.floor(frame / 1440) % 60;
      tc.textContent = `00:${String(mm).padStart(2, '0')}:${String(s).padStart(2, '0')}:${String(f).padStart(2, '0')}`;
    }
  };
  draw();
  const still = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  let seen = true;
  if ('IntersectionObserver' in window) new IntersectionObserver(([en]) => { seen = en.isIntersecting; }).observe(slate);
  if (!still) setInterval(() => { if (seen && !document.hidden) { frame += 3; draw(); } }, 125);
}

/* ---------- Clicks: play a film in place, filter the work ---------- */
document.addEventListener('click', (e) => {
  const play = e.target.closest('[data-play]');
  if (play) {
    const frame = document.createElement('iframe');
    frame.src = `https://www.youtube-nocookie.com/embed/${encodeURIComponent(play.dataset.play)}?autoplay=1&rel=0&playsinline=1`;
    frame.title = play.dataset.title || 'Video';
    frame.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen';
    frame.allowFullscreen = true;
    play.replaceWith(frame);
    return;
  }
  const clip = e.target.closest('[data-video]');
  if (clip) {
    const v = document.createElement('video');
    v.src = clip.dataset.video;
    v.poster = clip.dataset.poster || '';
    v.setAttribute('aria-label', clip.dataset.title || 'Video');
    v.controls = true; v.muted = true; v.loop = true; v.playsInline = true; v.autoplay = true;
    clip.replaceWith(v);
    v.focus();
    return;
  }
  const show = e.target.closest('[data-show]');
  if (show) {
    workState.show = show.dataset.show;
    const slot = show.closest('[data-render="work-all"]');
    if (slot) { renderWork(slot); const again = $(`[data-show="${workState.show}"]`, slot); if (again) again.focus(); }
  }
});
})();

/* A video starts sooner if the browser has already reached YouTube. Do that the
   moment a play button is pointed at, touched or focused, and only then. */
let warmed = false;
function warmVideo(e) {
  if (warmed || !e.target.closest || !e.target.closest('[data-play]')) return;
  warmed = true;
  for (const host of ['https://www.youtube-nocookie.com', 'https://i.ytimg.com']) {
    const link = document.createElement('link');
    link.rel = 'preconnect'; link.href = host;
    document.head.appendChild(link);
  }
}
for (const type of ['pointerover', 'touchstart', 'focusin']) document.addEventListener(type, warmVideo, { passive: true });

/* The next page starts loading the moment a link to it is pointed at or pressed, so it
   opens at once. Only this site's own pages, and only in browsers that offer it. */
if (window.HTMLScriptElement && HTMLScriptElement.supports && HTMLScriptElement.supports('speculationrules')) {
  const rules = document.createElement('script');
  rules.type = 'speculationrules';
  rules.textContent = JSON.stringify({ prefetch: [{ where: { and: [{ href_matches: new URL('.', location.href).pathname + '*' }, { not: { selector_matches: '[target], [download]' } }] }, eagerness: 'moderate' }] });
  document.head.appendChild(rules);
}

/* The page is built: let it be shown (see the line in each page's <head>). */
if (window.pageBuilt && !window.pageWaits) window.pageBuilt();
