(() => {
  'use strict';
  const DATA = window.JOBB, DONE = window.KLART || {};
  const $ = (s) => document.querySelector(s);
  /** Small helper: h('p.lead', {title: 'x'}, 'text', child) */
  const h = (tag, props, ...kids) => {
    const [name, ...classes] = tag.split('.');
    const el = document.createElement(name || 'div');
    if (classes.length) el.className = classes.join(' ');
    for (const [k, v] of Object.entries(props || {})) if (v !== undefined && v !== false) k in el && typeof v !== 'string' ? (el[k] = v) : el.setAttribute(k, v === true ? '' : v);
    for (const kid of kids.flat()) if (kid !== undefined && kid !== null && kid !== false) el.append(kid);
    return el;
  };
  const jobs = DATA.omgangar.flatMap((b) => b.jobb.map((j) => Object.assign(j, { omgang: b.nr })));
  const byId = new Map(jobs.map((j) => [j.id, j]));

  // What is finished: what the script has made, and what the person has ticked
  let ticked;
  try { ticked = JSON.parse(localStorage.getItem('bildpaket-klart') || '{}'); } catch { ticked = {}; }
  const done = (j) => ticked[j.id] ?? Boolean(DONE[j.id]);
  const file = (id) => (DONE[id] ? DONE[id].fil : ticked[id] ? 'ut/' + id + (byId.get(id)?.typ === 'film' ? '.mp4' : '.png') : null);

  const state = { omgang: 1, dit: 'gemini', kvar: false, sok: '' };
  const cards = $('#kort'), nav = $('#omgangar');

  const shape = (j) => j.typ === 'film'
    ? `Klipp på ${j.sek} sekunder`
    : [j.typ === 'ark' ? `Ark med ${j.kolumner} × ${j.rader} ${j.frilagd ? 'saker' : 'små målningar'}` : 'Målning', `format ${j.format}`, `storlek ${j.storlek}`, j.frilagd && !j.platt && state.dit === 'gemini' ? 'genomskinlig bakgrund' : j.frilagd ? 'enfärgad bakgrund' : ''].filter(Boolean).join(', ');
  const textOf = (j, tall) => (tall ? (j.staende === true ? j.text : j.staende) : state.dit === 'flow' && j.textfarg ? j.textfarg : j.text);
  const cellText = (j, t) => j.en[0] + t + (state.dit === 'flow' && j.en[2] ? j.en[2] : j.en[1]);

  function refCard(r, label) {
    const made = r.startsWith('ut:') ? r.slice(3) : null;
    const src = made ? file(made) : r;
    const name = made ? `${made} ${byId.get(made)?.namn ?? ''}` : DATA.referenser[r] ?? r;
    const inner = [h('span', { 'aria-hidden': 'true' }, src ? h('img', { src, alt: '', loading: 'lazy', width: 320, height: 200 }) : 'görs först'), (label ? label + ': ' : '') + name];
    return h('li', null, src ? h('a', { href: src, target: '_blank' }, inner) : h('a', { href: '#' + made }, inner));
  }

  const copyButton = (id, text, quiet) => h('span.copy', null, h(quiet ? 'button.quiet' : 'button', { type: 'button', command: '--copy', commandfor: id }, text), h('span.tip', { role: 'status' }));

  function card(j) {
    const film = j.typ === 'film', src = file(j.id);
    const box = h('input', { type: 'checkbox', checked: Boolean(done(j)) });
    box.addEventListener('change', () => { ticked[j.id] = box.checked; try { localStorage.setItem('bildpaket-klart', JSON.stringify(ticked)); } catch { /* private window */ } batches(); });
    const refs = film ? [j.start && refCard(j.start, 'Första bilden'), j.slut && refCard(j.slut, 'Sista bilden')] : j.ref.map((r, i) => refCard(r, String(i + 1)));
    const media = src && (film ? h('video', { src, controls: true, preload: 'none', playsInline: true, muted: true }) : h('img', { src, alt: `Färdig bild: ${j.namn}`, loading: 'lazy' }));
    if (media) media.addEventListener('error', () => media.closest('.result')?.remove());
    return h('article.card', { id: j.id },
      h('header', null, h('b', null, j.id), h('h3', null, j.namn), h('label.done', null, box, 'Klar')),
      h('p.what', null, shape(j)),
      media && (film ? h('div.result', null, media) : h('a.result', { href: src, target: '_blank' }, media)),
      refs.some(Boolean) && h('ul.refs', null, refs),
      j.titta && h('ul.look', { 'aria-label': 'Titta efter' }, j.titta.map((t) => h('li', null, t))),
      j.bruk && h('p.what', null, 'I spelet: ' + j.bruk),
      h('div.act', null, copyButton('t-' + j.id, 'Kopiera texten'), typeof j.staende === 'string' && copyButton('h-' + j.id, 'Stående variant', true)),
      h('details', null, h('summary', null, 'Läs texten'), h('pre', { id: 't-' + j.id, lang: 'en' }, textOf(j)), typeof j.staende === 'string' && h('pre', { id: 'h-' + j.id, lang: 'en' }, textOf(j, true))),
      j.rutor && cells(j));
  }

  /** The cells of a sheet, one by one. They are only built when somebody opens the list. */
  function cells(j) {
    const box = h('details', null, h('summary', null, `En ruta i taget (${j.rutor.length})`));
    box.addEventListener('toggle', () => {
      if (!box.open || box.children.length > 1) return;
      box.append(h('ul.cells', null, j.rutor.map(([name, t]) => {
        const id = `c-${j.id}-${name}`;
        return h('li', null, h('div', null, h('b', null, name + ' '), h('span', { lang: 'en' }, t)), copyButton(id, 'Kopiera', true), h('pre', { id, hidden: true }, cellText(j, t)));
      })));
    });
    return box;
  }

  function batches() {
    nav.replaceChildren(...DATA.omgangar.map((b) => {
      const n = b.jobb.filter(done).length;
      const button = h('button', { type: 'button', 'aria-current': state.omgang === b.nr && !state.sok ? 'true' : undefined }, h('b', null, String(b.nr)), b.namn, h('small', null, n === b.jobb.length ? 'Allt klart' : `${n} av ${b.jobb.length} klara`));
      button.addEventListener('click', () => { state.omgang = b.nr; state.sok = $('#sok').value = ''; draw(); $('#verktyg').scrollIntoView({ block: 'start' }); });
      return button;
    }));
    const now = nav.querySelector('[aria-current]');
    if (now && nav.scrollWidth > nav.clientWidth) nav.scrollTo({ left: now.offsetLeft - 20 });
  }

  function draw() {
    const words = state.sok.toLowerCase().split(/\s+/).filter(Boolean);
    const all = words.length
      ? jobs.filter((j) => { const text = `${j.id} ${j.namn} ${(j.rutor || []).map((c) => c[0]).join(' ')}`.toLowerCase(); return words.every((w) => text.includes(w)); })
      : jobs.filter((j) => j.omgang === state.omgang);
    const list = all.filter((j) => !state.kvar || !done(j));
    const b = DATA.omgangar.find((x) => x.nr === state.omgang);
    $('#omgang-text').replaceChildren(...(words.length ? [h('h3', null, list.length === 1 ? 'En träff' : `${list.length} träffar`)] : [h('h3', null, b.namn), h('p', null, b.varfor)]));
    cards.replaceChildren(...(list.length ? list.map(card) : [h('p.none', null, words.length ? 'Inget heter så. Prova ett annat ord, till exempel ”kista”.' : 'Allt i den här omgången är klart.')]));
    batches();
  }

  // The film strip at the top
  const shots = jobs.filter((j) => j.id.startsWith('FILM'));
  $('#tavla').append(...shots.map((j) => {
    const start = j.start.startsWith('ut:') ? j.start.slice(3) : null, src = start ? file(start) : j.start;
    const link = h('a', { href: '#' + j.id }, h('div.frame', null, src ? h('img', { src, alt: '', loading: 'lazy' }) : `Startbilden ${start} görs i omgång 1`), h('h3', null, j.namn.replace(/^\d+\. /, '')));
    return h('div.shot', null, link, h('p', null, `${j.sek} sekunder. ${j.bruk ?? 'Bara ljud, ingen röst.'}`));
  }));

  /** A link to an order opens the batch it lives in. */
  function follow() {
    const j = byId.get(decodeURIComponent(location.hash.slice(1)));
    if (!j) return;
    state.omgang = j.omgang; state.sok = $('#sok').value = ''; state.kvar = $('#kvar').checked = false;
    draw();
    const el = document.getElementById(j.id), go = () => el.scrollIntoView({ block: 'start', behavior: 'instant' });
    el.setAttribute('tabindex', '-1'); el.focus({ preventScroll: true });
    // The orders above get their real height only when they come into view, so aim twice
    go(); requestAnimationFrame(() => requestAnimationFrame(go));
  }
  addEventListener('hashchange', follow);

  for (const r of document.querySelectorAll('input[name=dit]')) r.addEventListener('change', () => { state.dit = r.value; draw(); });
  $('#kvar').addEventListener('change', (e) => { state.kvar = e.target.checked; draw(); });
  let later; $('#sok').addEventListener('input', (e) => { clearTimeout(later); later = setTimeout(() => { state.sok = e.target.value.trim(); draw(); }, 120); });

  // Copying. The page is opened straight from the disk, so there is an old fashioned way as a reserve
  const timers = new WeakMap(); let last = '';
  function report(button, ok) {
    const tip = button.nextElementSibling;
    clearTimeout(timers.get(button));
    button.removeAttribute('data-copied'); button.removeAttribute('data-failed');
    tip.textContent = '';
    void button.offsetWidth;
    button.setAttribute(ok ? 'data-copied' : 'data-failed', '');
    let message = ok ? 'Kopierad' : 'Gick inte att kopiera';
    if (message === last) message += '\u00A0';
    last = message;
    requestAnimationFrame(() => (tip.textContent = message));
    timers.set(button, setTimeout(() => { button.removeAttribute('data-copied'); button.removeAttribute('data-failed'); tip.textContent = ''; }, 2000));
  }
  function oldWay(text) {
    const before = document.activeElement, field = Object.assign(document.createElement('textarea'), { value: text });
    field.setAttribute('readonly', ''); field.style.cssText = 'position:fixed;inset-block-start:0;opacity:0';
    document.body.append(field); field.select();
    try { return document.execCommand('copy'); } finally { field.remove(); before?.focus({ preventScroll: true }); }
  }
  async function copy(button, target) {
    const text = target.textContent.trim();
    try { await navigator.clipboard.writeText(text); report(button, true); } catch { report(button, oldWay(text)); }
  }
  document.addEventListener('command', (e) => { if (e.command === '--copy') copy(e.source, e.target); }, true);
  if (!('CommandEvent' in window)) document.addEventListener('click', (e) => {
    const button = e.target.closest('button[command="--copy"]'), target = button && document.getElementById(button.getAttribute('commandfor'));
    if (target) copy(button, target);
  });

  draw();
  follow();
})();
