/**
 * Turns the plan in docs/masterplan into the page at /plan/. The texts are the only source: change a word there and
 * the page follows. It is a Vite plugin, so paintings get the same names and the same cache as in the game.
 */
import { existsSync, readFileSync } from 'node:fs';
import { basename } from 'node:path';
import { fileURLToPath } from 'node:url';
import { marked } from 'marked';
import { FACES, VEX_FACES, WHO } from './faces.mjs';

const root = new URL('../../', import.meta.url);
const read = (file) => readFileSync(new URL(file, root), 'utf8');
const have = (file) => existsSync(new URL(file, root));

/** Every part is a place in the mine, from the village down to the heart. */
export const PARTS = [
  { file: '00-las-mig-forst', id: 'start', zone: 'surface', place: 'Randen', from: 0, to: 0, short: 'Översikt' },
  { file: '01-handlingen', id: 'handlingen', zone: 'mine', place: 'Gruvmynningen', from: 0, to: 180, short: 'Handlingen' },
  { file: '02-manus', id: 'manus', zone: 'glow', place: 'Lyseskogen', from: 180, to: 350, short: 'Manuset' },
  { file: '03-skolan-och-rorelserna', id: 'skolan', zone: 'frost', place: 'Frostvalven', from: 350, to: 800, short: 'Skolan' },
  { file: '04-vapen-krom-och-verkstad', id: 'verkstaden', zone: 'acid', place: 'Syrasumpen', from: 800, to: 1080, short: 'Verkstaden' },
  { file: '05-uppdrag', id: 'uppdrag', zone: 'city', place: 'Sjunkna staden', from: 1080, to: 1350, short: 'Uppdragen' },
  { file: '06-kistor-och-beloningar', id: 'kistor', zone: 'magma', place: 'Magmasmedjan', from: 1350, to: 1950, short: 'Kistorna' },
  { file: '07-dod-miner-grafik-ljud', id: 'doden', zone: 'crystal', place: 'Kristallkatedralen', from: 1950, to: 2550, short: 'Döden' },
  { file: '08-siffror', id: 'siffror', zone: 'core', place: 'Abyssala kärnan', from: 2550, to: 3000, short: 'Siffrorna' },
  { file: '09-byggordning', id: 'bygget', zone: 'root', place: 'Rötterna', from: 3000, to: 3900, short: 'Bygget' },
  { file: '10-listorna', id: 'listorna', zone: 'heart', place: 'Hjärtat', from: 3900, to: 4350, short: 'Listorna' },
];
const HOUSES = { genelab: 'Genlabbet', clinic: 'Kliniken', forge: 'Smedjan', pods: 'Klonkapslarna', mast: 'Radiomasten', refinery: 'Raffinaderiet', vault: 'Valvet' };
/** What Vex looks like next to every knot on the rope of the first 45 minutes. */
const ROPE_FACES = 'wide crosseyed think sly evil scream wave nervous happy sad scared exhausted stalks stars angry suspicious love silly'.split(' ');
const STATES = { Klar: 'done', Pågår: 'going', Väntar: 'waits' };
const COLOURS = [/^(vanlig|grå)\b/i, /^(ovanlig|grön)(?![a-zåäö])/i, /^(sällsynt|blå)(?![a-zåäö])/i, /^(episk|lila)\b/i, /^(legendarisk|gulorange)\b/i, /^(mytisk(?!\+)|röd)\b/i, /^mytisk\+/i];
/** Tables that are really a few lists side by side, by their first heading. */
const LISTS = new Set(['Pipa: hur skottet lämnar', 'Sikte: vad du ser', 'Blixt', 'Röra sig', 'Skynda sig', 'Döden', 'Verkstaden']);

const esc = (s) => s.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
/** The words alone. */
const plain = (md) => md.replace(/!?\[([^\]]*)\]\([^)]*\)/g, '$1').replace(/[*`]/g, '').trim();
const slug = (md) => plain(md).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const metres = (n) => String(n).replace(/\B(?=(\d{3})+$)/g, '\u00a0');

marked.use({
  renderer: {
    /** Links between the texts become places on the page. */
    link({ href, tokens }) {
      const text = this.parser.parseInline(tokens);
      const [, file, at] = /^(\d\d-[\w-]+)\.md(?:#(.*))?$/.exec(href) ?? [];
      const part = PARTS.find((p) => p.file === file);
      if (file && !part) throw new Error(`The plan links to ${href}, which is not a part.`);
      return part ? `<a href="#${part.id}${at ? `-${slug(decodeURI(at))}` : ''}">${text}</a>` : `<a href="${esc(href)}" rel="noreferrer">${text}</a>`;
    },
    image({ text }) {
      throw new Error(`The picture "${text}" has to stand in a paragraph of its own.`);
    },
  },
});
const star = '<i></i>';
const inline = (md) => marked.parseInline(md.trim()).replace(/★+/g, (s) => `<span class="stars" role="img" aria-label="${s.length} ${s.length > 1 ? 'stjärnor' : 'stjärna'}">${star.repeat(s.length)}</span>`);

// ------------------------------------------------------------------------------------------------ Pictures

const PICTURES = JSON.parse(read('tools/plan/pictures.json'));
const SHEETS = new Set(['vex', 'kaelen', 'ripper', 'smith', 'radio', 'engineer', 'nova', 'overseer', 'mother']);
const small = (file, cls) => `<img class="${cls}" src="/src/plan/art/${file}.webp" alt="" width="80" height="80" loading="lazy" decoding="async">`;

/** One face out of a sheet, or the only portrait there is. */
function face(who, mood = 'calm') {
  if (!SHEETS.has(who)) return `<span class="face">${small(who === 'boss' ? 't-bx_5' : `who-${who}`, 'face__one')}</span>`;
  const i = (who === 'vex' ? VEX_FACES : FACES).indexOf(mood);
  if (i < 0) throw new Error(`${who} has no face "${mood}"`);
  return `<span class="face face--${who}" style="--c:${(i % 4) + (i > 15 ? 4 : 0)};--r:${Math.floor((i % 16) / 4)}"></span>`;
}

/** The painted thing with this name, if there is one. `where` tells apart things that are called the same. */
function thumb(name, where = '') {
  const bare = name.replace(/[.:]$/, '');
  const id = PICTURES[`${where}|${name}`] ?? PICTURES[name] ?? PICTURES[`${where}|${bare}`] ?? PICTURES[bare];
  return !id ? '' : id[0] === '@' ? face(id.slice(1)) : small(`t-${id}`, 'thumb');
}
/** A cell or a point starts with its name in bold, or is nothing but a name. */
const nameOf = (md) => plain(/^\*\*(.+?)\*\*/.exec(md)?.[1] ?? md);

function picture(alt, src, first = false) {
  const id = basename(src, '.webp');
  if (id.startsWith('bx_')) {
    return `<figure class="boss"><img src="/src/assets/art/world/${id}.webp" alt="" loading="lazy" decoding="async"><figcaption>${esc(alt)}</figcaption></figure>`;
  }
  const at = '/src/assets/art/scenes/';
  if (!have(`${at.slice(1)}${id}.webp`)) throw new Error(`No picture ${src}`);
  const half = have(`${at.slice(1)}${id}-small.webp`) ? ` srcset="${at}${id}-small.webp 960w, ${at}${id}.webp 1920w" sizes="(min-width: 70rem) 56rem, 100vw"` : '';
  const tall = first && id.endsWith('-wide') ? `<source media="(orientation: portrait)" srcset="${at}${id.replace('-wide', '-tall')}.webp">` : '';
  const load = first ? 'decoding="async"' : 'loading="lazy" decoding="async"';
  const img = `<img src="${at}${id}.webp"${half} alt="${first ? '' : esc(alt)}" width="1920" height="1080" ${load}>`;
  const caption = first ? '' : `<figcaption>${esc(alt)}</figcaption>`;
  return `<figure class="pic${id.startsWith('room-') ? ' pic--room' : ''}" data-life="${id}">${tall ? `<picture>${tall}${img}</picture>` : img}${caption}</figure>`;
}
const pictureOf = (t) => (t?.type === 'paragraph' && t.tokens.every((x) => x.type === 'image' || !x.raw.trim()) ? t.tokens.filter((x) => x.type === 'image') : null);

/** Several pictures in one paragraph are rooms to walk through. */
const rooms = (all) => `<div class="rooms">
  <div class="rooms__row" role="group" aria-label="Husen inifrån">${all.map((x) => picture(x.text, x.href)).join('')}</div>
  <div class="rooms__doors">${all.map((x) => `<button type="button" data-nav>${thumb(x.text)}<span>${esc(x.text)}</span></button>`).join('')}</div>
</div>`;

// ------------------------------------------------------------------------------------------------ Tables

const rarity = (cell) => COLOURS.findIndex((c) => c.test(plain(cell)));
const gem = (n) => `<i class="gem gem-${n}"></i>`;
const numeric = /^(–|[×+-]?\s?[\d\s\u00a0,.]+\s?(m|s|h|%|min|guld)?|\p{L}+ ★+)$/u;

function table(t, at) {
  let heads = t.header.map((h) => h.text);
  let rows = t.rows.map((r) => r.map((c) => c.text));
  if (heads[1] === 'Vad som står där') return doors(rows);
  if (heads[2] === 'Du kan nu') return rope(rows);
  if (heads[0] === 'Du sa') return wishes(rows);
  if (heads[0] === 'Dag') return week(rows);
  if (heads[1] === 'Paket') return builds(rows);
  if (heads[1] === 'Bit') return moves(rows);
  if (LISTS.has(heads[0])) return lists(heads, rows, at);
  if (heads.every((h) => !h)) return `<ul class="bits">${rows.flat().filter(Boolean).map((c) => `<li>${thumb(nameOf(c), at)}<span>${inline(c)}</span></li>`).join('')}</ul>`;
  if (heads.length === 4 && heads[0] === heads[2]) {
    rows = [...rows.map((r) => r.slice(0, 2)), ...rows.map((r) => r.slice(2))].filter((r) => r[0]);
    heads = heads.slice(0, 2);
  }
  const values = rows.flatMap((r) => r.slice(1)).filter(Boolean);
  const matrix = heads.length > 3 && values.filter((v) => numeric.test(plain(v))).length > values.length * 0.6;
  // The name is the first thing in bold or with a picture. Short things before it, like a number, become a badge.
  const named = heads.findIndex((_, i) => rows.some((r) => /^\*\*/.test(r[i]) || thumb(nameOf(r[i]), at)));
  const title = matrix || named < 0 ? 0 : named;
  const texts = heads.filter((_, i) => i !== title && i > title).length;
  const cell = (r, i) => {
    const colour = rarity(r[i]);
    const pic = i === title ? (colour >= 0 ? gem(colour) : thumb(nameOf(r[i]), at)) : /^(lila|grå|grön|blå|röd|gulorange)$/i.test(r[i]) ? gem(colour) : '';
    const tag = i === title ? 'th scope="row"' : 'td';
    const cls = [i === title ? 't-name' : i < title ? 't-badge' : '', matrix && i !== title && numeric.test(plain(r[i])) ? 't-num' : '', r[i] ? '' : 't-none'].filter(Boolean).join(' ');
    return `<${tag}${cls ? ` class="${cls}"` : ''}>${pic}<span>${inline(r[i])}</span></${tag.slice(0, 2)}>`;
  };
  const body = rows.map((r) => {
    const colour = Math.max(rarity(r[0]), rarity(r[title]));
    return `<tr${colour >= 0 ? ` class="rar rar-${colour}"` : ''}>${heads.map((_, i) => cell(r, i)).join('')}</tr>`;
  });
  const labels = texts > 1 || matrix ? ` style="${esc(heads.map((h, i) => `--label-${i + 1}:"${plain(h)}"`).join(';'))}"` : '';
  const box = matrix ? `class="table table--wide" role="region" tabindex="0" aria-label="${esc(at)}"` : `class="table${labels ? '' : ' table--pair'}"`;
  return `<div ${box}${labels}><table><thead><tr>${heads.map((h) => `<th scope="col">${inline(h)}</th>`).join('')}</tr></thead><tbody>${body.join('')}</tbody></table></div>`;
}

const lists = (heads, rows, at) => `<div class="lists" style="--n:${heads.length}">${heads
  .map((h, i) => {
    const [name, about] = h.split(': ');
    const all = rows.map((r) => r[i]).filter(Boolean);
    return `<section class="list"><h4>${thumb(name, at)}${esc(name)}${about ? `<small>${esc(about)}</small>` : ''}</h4><ul>${all.map((c) => `<li>${thumb(nameOf(c), at)}<span>${inline(c)}</span></li>`).join('')}</ul></section>`;
  })
  .join('')}</div>`;

/** The parts of the plan, as places to go down to. */
const doors = (rows) => `<ol class="doors">${rows
  .map(([link, about, ask]) => {
    const [, n, name, file] = /^\[(\d+)\. (.+)\]\((.+)\.md\)$/.exec(link);
    const p = PARTS.find((x) => x.file === file);
    const id = heroOf(p).replace(/-(wide|tall)$/, '');
    const src = have(`src/assets/art/scenes/${id}-small.webp`) ? `${id}-small` : id;
    return `<li><a class="door" href="#${p.id}" data-nav data-part="${p.id}" data-zone="${p.zone}">
      <span class="door__pic"><img src="/src/assets/art/scenes/${src}.webp" alt="" width="960" height="540" loading="lazy" decoding="async"></span>
      <span class="door__deep">${metres(p.from)} m <i>${p.place}</i></span>
      <span class="door__name"><b>${n}</b>${esc(name)}</span>
      <span class="door__about">${inline(about)}</span>
      <span class="door__ask">${inline(ask[0].toUpperCase() + ask.slice(1))}</span>
      <span class="door__read" hidden></span></a></li>`;
  })
  .join('')}</ol>`;

const rope = (rows) => `<div class="rope"><div class="rope__vex" aria-hidden="true">${face('vex', 'calm')}</div><ol>${rows
  .map(([time, what, can], i) => {
    const mood = ROPE_FACES[i];
    const at = VEX_FACES.indexOf(mood);
    const skill = can && can !== 'ingenting' ? `<span class="skill">${thumb(can)}<small>Du kan nu</small> ${inline(can)}</span>` : '';
    return `<li data-c="${(at % 4) + (at > 15 ? 4 : 0)}" data-r="${Math.floor((at % 16) / 4)}"${skill ? ' class="is-big"' : ''}><time>${time}</time><p>${inline(what)}</p>${skill}</li>`;
  })
  .join('')}</ol></div>`;

/** Numbers in the right column are parts of the plan. */
const wishes = (rows) => `<ul class="wishes">${rows
  .map(([said, where]) => {
    const links = where.replace(/\d+/g, (n) => {
      const p = PARTS[Number(n)];
      return `<a href="#${p.id}"><b>${n}</b> ${p.short}</a>`;
    });
    return `<li><q>${inline(said)}</q><span>${links}</span></li>`;
  })
  .join('')}</ul>`;

const week = (rows) => `<ol class="week">${rows
  .map(([day, chest, colour]) => {
    const c = rarity(colour);
    return `<li class="rar rar-${c < 0 ? 6 : c}"><small>Dag ${day}</small>${thumb(chest)}<b>${esc(chest)}</b><span>${esc(colour)}</span></li>`;
  })
  .join('')}</ol>`;

const LEVELS = ['I', 'II', 'III', 'IV', 'V', 'Mytisk'];
const moves = (rows) => `<ol class="moves">${rows
  .map(([name, piece, where, ...steps]) => {
    const n = plain(name);
    const all = steps.map((s, i) => `<li${i === 5 ? ' class="is-myth"' : /^\*\*/.test(s) ? ' class="is-new"' : ''}><b>${LEVELS[i]}</b><span>${inline(s)}</span></li>`);
    return `<li class="move" id="skolan-${slug(n)}"><header>${thumb(n)}<h4>${n}</h4><p>Biten: ${inline(piece)}<i>${where}</i></p></header><ol>${all.join('')}</ol></li>`;
  })
  .join('')}</ol>`;

const state = (s) => `<span class="state state--${STATES[s]}">${s}</span>`;
const SIZES = { S: 'litet paket', M: 'mellanstort paket', L: 'stort paket' };
const builds = (rows) => `<ol class="builds">${rows
  .map(([nr, what, when, code, size, s]) => {
    if (!STATES[s]) throw new Error(`Package ${nr} is "${s}", which is not a state.`);
    const n = plain(nr);
    return `<li class="build" id="bygget-${n.replace('.', '-')}" data-state="${STATES[s]}" data-n="${n}" tabindex="-1"><div class="build__top"><b class="build__n">${n}</b>${state(s)}<abbr title="${SIZES[size]}">${size}</abbr></div>
      <p class="build__what">${inline(what)}</p><p class="build__when"><b>Klart när</b> ${inline(when)}</p><p class="build__code">${inline(code)}</p></li>`;
  })
  .join('')}</ol>`;

// ------------------------------------------------------------------------------------------------ Running text

const FACT_ART = { Djup: 'fall_far', Rörelse: 'btn_dash', Rörelser: 'btn_dash', 'Nytt hus': 'tab_base', Avstickare: 'tab_quests', Tid: 'rel_hourglass', Plats: 'tab_base', Krok: 'rm_hook', Belöning: 'chest_gold', Känsla: 'core_stitch', Skämt: 'mod_hic', 'Kommer efter': 'rel_hourglass', Var: 'fall_far', När: 'rel_hourglass', Varför: 'tab_quests', 'Taket höjs': '' };
const STILL_THERE = /\s*(Finns i (?:spelet i )?dag och (ligger kvar|byggs ut)[^.]*\.)\s*$/;

/** A line like "**Djup:** 70 m. **Rörelse:** Dash." becomes a row of signs. */
function facts(md) {
  const bits = md.split(/\*\*([^*]+)\*\*/);
  if (bits[0].trim() || bits.length < 3) return '';
  const out = [];
  let kept = '';
  for (let i = 1; i < bits.length; i += 2) {
    const key = bits[i].trim();
    let value = bits[i + 1].trim();
    const still = STILL_THERE.exec(value);
    if (still) {
      kept = still[2] === 'byggs ut' ? 'Finns i dag, byggs ut' : 'Finns i dag, ligger kvar';
      value = value.replace(STILL_THERE, '');
    }
    if (key.endsWith(':')) {
      const name = key.slice(0, -1);
      const clean = value.replace(/([^.])\.$/, '$1');
      const colour = name === 'Taket höjs' ? COLOURS.findIndex((c) => clean.split(/[\s.]+/).some((w) => c.test(w))) : -1;
      const own = name.startsWith('Rörelse') || name === 'Nytt hus' ? thumb(plain(clean).split(/[,(]| [IV]+$/)[0].replace(/ [IV]+$/, '').replace('Tyst landning', 'Landning').trim()) : '';
      const pic = colour >= 0 ? gem(colour) : own || (FACT_ART[name] ? small(`t-${FACT_ART[name]}`, 'thumb') : '');
      out.push(`<div${plain(clean).length > 44 ? ' class="is-long"' : ''}>${pic}<dt>${name}</dt><dd>${inline(clean)}</dd></div>`);
    } else {
      if (value) return '';
      for (const flag of key.split(/\.\s*/).filter(Boolean)) {
        if (flag.length > 50) return '';
        out.push(`<div class="is-flag"><dt>${/^Boss/.test(flag) ? 'Boss' : 'Obs'}</dt><dd>${esc(flag)}</dd></div>`);
      }
    }
  }
  if (!out.some((o) => !o.includes('is-flag')) && out.length < 2) return '';
  if (kept) out.push(`<div class="is-kept"><dt>I spelet</dt><dd>${kept}</dd></div>`);
  return `<dl class="facts">${out.join('')}</dl>`;
}

function list(t) {
  if (/^\*\*\d+–\d+ s\. /.test(t.items[0].text)) {
    return `<ol class="film">${t.items.map((x) => { const [, time, name, rest] = /^\*\*(\d+–\d+ s)\. (.+?)\*\*\s*([\s\S]*)$/.exec(x.text); return `<li><time>${time}</time><p><b>${inline(name)}</b> ${inline(rest)}</p></li>`; }).join('')}</ol>`;
  }
  const items = t.items.map((x) => `<li><span>${inline(x.text)}</span></li>`).join('');
  return t.ordered ? `<ol class="steps">${items}</ol>` : `<ul class="points">${items}</ul>`;
}

function asks(t) {
  return `<ol class="asks">${t.items
    .map((x, i) => {
      const [, ask, rest] = /^\*\*(.+?)\*\*\s*([\s\S]*)$/.exec(x.text);
      const [, about, otherwise] = /^([\s\S]*?)\*([^*]+)\*\s*$/.exec(rest);
      const n = i + 1;
      return `<li class="ask" data-ask="${esc(plain(ask))}" data-else="${esc(plain(otherwise))}"><h3 id="ask-${n}">${inline(ask)}</h3>${about.trim() ? `<p>${inline(about)}</p>` : ''}
        <div class="ask__pick" role="radiogroup" aria-labelledby="ask-${n}">
          <label><input type="radio" name="ask-${n}" value="" checked data-nav><span>${inline(otherwise)}</span></label>
          <label class="needs-js"><input type="radio" name="ask-${n}" value="own" data-nav><span>Jag vill svara själv</span></label></div>
        <textarea class="needs-js" rows="2" aria-labelledby="ask-${n}" placeholder="Skriv här. Det sparas på den här enheten." hidden data-nav></textarea></li>`;
    })
    .join('')}</ol>`;
}

// ------------------------------------------------------------------------------------------------ The script

const LINES = JSON.parse(read('docs/masterplan/repliker.json'));
const BY_NAME = Object.fromEntries(Object.values(WHO));
let spoken = 0;

function talk(t) {
  return `<div class="talk">${t.items
    .map((x) => {
      const [, name, sv, en] = /^\*\*(.+?):\*\* ([\s\S]*?)\n\s*> ([\s\S]*)$/.exec(x.text);
      const line = LINES[spoken++];
      if (line.sv !== sv.trim()) throw new Error(`Line ${line.id} is not the same in 02-manus.md and repliker.json. Run tools/plan/manus.mjs.`);
      const who = BY_NAME[name];
      const say = (s) => esc(s).replace(/\{dödar\}|\{deaths\}/g, '<i class="var">43</i>');
      const words = `<p lang="sv">${say(line.sv)}</p><p lang="en">${say(line.en)}</p>`;
      if (who === 'text') return `<div class="title-card">${words}</div>`;
      return `<div class="say say--${who}">${face(who, line.mood)}<div class="say__box"><b>${esc(name)}</b>${words}</div></div>`;
    })
    .join('')}</div>`;
}

// ------------------------------------------------------------------------------------------------ Parts

const lex = (p) => marked.lexer(read(`docs/masterplan/${p.file}.md`)).filter((t) => t.type !== 'space');
const heroOf = (p) => basename(pictureOf(lex(p)[1])[0].href, '.webp');
/** "K6. Malmbanan" and "Akt 1: Hem" have a sign in front of the name. */
const splitName = (md) => /^((?:[PK]\d+|Etapp \d+|Epilog|Överallt|Efter slutet|Akt \d))[.:] (.+)$/.exec(md)?.slice(1) ?? ['', md];

function part(p) {
  const tokens = lex(p);
  const title = tokens.shift().text;
  const [hero] = pictureOf(tokens.shift());
  const sections = [{ html: '' }];
  let lead = '';
  for (let i = 0; i < tokens.length; i++) {
    const t = tokens[i];
    const now = sections.at(-1);
    const at = now.text ?? title;
    if (t.type === 'heading') {
      const [sign, name] = splitName(t.text);
      sections.push({ id: `${p.id}-${slug(t.text)}`, level: t.depth, sign, name, text: plain(t.text), html: '' });
      continue;
    }
    const shown = pictureOf(t);
    if (shown) now.html += shown.length > 1 ? rooms(shown) : picture(shown[0].text, shown[0].href);
    else if (t.type === 'table') now.html += table(t, at);
    else if (t.type === 'list') {
      if (p.id === 'manus' && now.id) now.html += talk(t);
      else if (at === 'Frågor till dig') now.html += asks(t);
      // The first two lines there explain how the text file is written, not this page.
      else now.html += list(p.id === 'manus' ? { ...t, items: t.items.slice(2) } : t);
    } else if (t.type === 'blockquote') now.html += `<blockquote>${t.tokens.filter((x) => x.type === 'paragraph').map((x) => `<p>${inline(x.text)}</p>`).join('')}</blockquote>`;
    else if (t.type === 'code') now.html += `<pre><code>${esc(t.text)}</code></pre>`;
    else if (t.type === 'paragraph') {
      if (!lead && sections.length === 1) lead = `<p class="lead">${inline(t.text)}</p>`;
      else if (p.id === 'manus' && now.id && !now.html) now.html += `<p class="also" lang="en">${inline(t.text)}</p>`;
      else if (p.id === 'manus' && now.id && /^\*[^*]+\*$/.test(t.text)) now.html += `<p class="stage">${inline(t.text.slice(1, -1))}</p>`;
      else if (/^\*”[^*]+”\*$/.test(t.text)) now.html += `<p class="quote">${inline(t.text.slice(1, -1))}</p>`;
      else now.html += (p.id === 'handlingen' || p.id === 'uppdrag' ? facts(t.text) : '') || `<p>${inline(t.text)}</p>`;
    } else throw new Error(`${p.file}: nothing draws a ${t.type}`);
  }
  const [intro, ...rest] = sections;
  const ids = new Set();
  for (const s of rest) {
    while (ids.has(s.id)) s.id += '-2';
    ids.add(s.id);
  }
  return { ...p, title, hero, lead, intro: intro.html, sections: rest };
}

/** All packages of the build order, by stage. */
function progress() {
  const all = [];
  for (const t of lex(PARTS.find((p) => p.id === 'bygget'))) {
    if (t.type === 'heading') all.push({ name: plain(t.text), packs: [] });
    if (t.type === 'table' && t.header[1].text === 'Paket') all.at(-1).packs.push(...t.rows.map((r) => ({ n: plain(r[0].text), what: plain(r[1].text), state: STATES[r[5].text], word: r[5].text })));
  }
  const stages = all.filter((s) => s.packs.length);
  const packs = stages.flatMap((s) => s.packs);
  const count = (s) => packs.filter((x) => x.state === s).length;
  return { stages, total: packs.length, done: count('done'), going: count('going'), waits: count('waits') };
}

const DONE = progress();
const meter = `<div class="meter"><p id="meter-text"><b>${DONE.done}</b> av ${DONE.total} paket klara <span>${DONE.going} pågår nu</span></p>
  <progress max="${DONE.total}" value="${DONE.done}" aria-labelledby="meter-text"></progress></div>`;

/** One drop per package: full, half full or empty. */
const drops = `<div class="drops"><div class="drops__key"><span><i class="drop drop--done"></i>${DONE.done} klara</span><span><i class="drop drop--going"></i>${DONE.going} pågår</span><span><i class="drop drop--waits"></i>${DONE.waits} väntar</span></div>
  <ol>${DONE.stages
    .map((s) => {
      const [sign, name] = splitName(s.name);
      return `<li><span class="drops__name"><b>${sign}</b> ${esc(name)}</span><span class="drops__row">${s.packs
        .map((x) => `<a class="drop drop--${x.state}" href="#bygget-${x.n.replace('.', '-')}" data-nav data-tip="${esc(`${x.n} ${x.what}`)}" aria-label="${esc(`${x.n} ${x.what}. ${x.word}.`)}"></a>`)
        .join('')}</span></li>`;
    })
    .join('')}</ol></div>`;
const FILTER = `<div class="filter needs-js" role="group" aria-label="Visa paket">${[['', 'Alla', DONE.total], ['done', 'Klara', DONE.done], ['going', 'Pågår', DONE.going], ['waits', 'Väntar', DONE.waits]]
  .map(([id, name, n], i) => `<button type="button" data-nav data-show="${id}" aria-pressed="${i === 0}">${name} <small>${n}</small></button>`)
  .join('')}</div>`;
const LANGUAGE = `<div class="filter filter--talk needs-js" role="group" aria-label="Språk i manuset">${[['sv', 'Svenska'], ['en', 'English'], ['both', 'Båda']]
  .map(([id, name], i) => `<button type="button" data-nav data-talk="${id}" aria-pressed="${i === 0}">${name}</button>`)
  .join('')}</div>`;

const heading = (s) => `<h${s.level}>${s.sign ? `<span class="sign">${s.sign}</span> ` : ''}${inline(s.name)}</h${s.level}>`;
const section = (s) => `<section class="sec sec--${s.level}" id="${s.id}" tabindex="-1">${heading(s)}\n${s.html}</section>`;

function article(p, i, all) {
  const next = all[i + 1];
  const first = i === 0;
  const head = first
    ? `<header class="top top--start">${picture('', p.hero.href, true)}
        <div class="top__text"><img class="logo" src="/src/assets/art/items/logo.webp" alt="Abyssal Slime" width="900" height="478"><h1>${esc(p.title)}</h1></div>
        <div class="top__go"><a class="go" href="#handlingen" data-nav id="go">Börja läsa</a>${meter}</div></header>`
    : `<header class="top">${picture('', p.hero.href, true)}<div class="top__text"><p class="deep"><b>${metres(p.from)} m</b> ${p.place}</p><h1>${esc(p.title)}</h1></div></header>`;
  const extra = p.id === 'bygget' ? drops + FILTER : p.id === 'manus' ? LANGUAGE : '';
  const notes = `<section class="notes needs-js"><h2 id="notes-${p.id}">Dina tankar om ${first ? 'planen' : 'den här delen'}</h2>
      <textarea rows="3" aria-labelledby="notes-${p.id}" data-notes="${p.id}" data-nav placeholder="Vad är bra? Vad saknas? Det sparas på den här enheten."></textarea>
      <div class="copy"><button type="button" class="btn" command="--copy" commandfor="answers" data-nav>Kopiera svar och tankar</button><span class="tip" role="status"></span></div>
      <p class="hint">Klistra in i chatten med mig, så rättar jag planen.</p></section>`;
  const on = next
    ? `<a class="next" href="#${next.id}" data-nav data-zone="${next.zone}"><img src="/src/assets/art/scenes/${basename(next.hero.href, '.webp').replace(/^(cover-\w+)-wide$/, '$1-small').replace(/^(scene-\w+)$/, '$1-small')}.webp" alt="" width="960" height="540" loading="lazy" decoding="async"><span><small>${metres(next.from)} m ner</small><b>${esc(next.title)}</b></span></a>`
    : `<a class="next" href="#start" data-nav data-zone="surface"><img src="/src/assets/art/scenes/cover-family-small.webp" alt="" width="960" height="540" loading="lazy" decoding="async"><span><small>Hela vägen upp</small><b>Tillbaka till Randen</b></span></a>`;
  return `<article class="part" id="${p.id}" data-zone="${p.zone}" data-from="${p.from}" data-to="${p.to}" data-place="${p.place}" data-short="${p.short}" tabindex="-1" aria-label="${esc(p.title)}">
    ${head}<div class="body">${p.lead}${extra}${p.intro}${p.sections.map(section).join('\n')}${notes}${on}</div></article>`;
}

const contents = (all) => `<ol class="shaft">${all
  .map((p, i) => `<li data-part="${p.id}" data-zone="${p.zone}"><a class="stop" href="#${p.id}" data-nav><small>${i ? `${metres(p.from)} m` : 'Uppe'}</small><b>${p.short}</b><i class="stop__read"></i></a>
    <ol>${p.sections.map((s) => `<li class="is-${s.level}"><a href="#${s.id}" data-nav>${s.sign ? `<b>${s.sign}</b> ` : ''}${esc(plain(s.name))}</a></li>`).join('')}</ol></li>`)
  .join('')}</ol>`;

/** Everything that depends on the texts, for the empty places in plan/index.html. */
export function planHtml() {
  spoken = 0;
  const all = PARTS.map(part);
  const html = all.map(article).join('\n');
  if (spoken !== LINES.length) throw new Error(`The page shows ${spoken} of ${LINES.length} lines.`);
  const ids = new Set([...html.matchAll(/\sid="([^"]+)"/g)].map((m) => m[1]));
  for (const [, to] of html.matchAll(/href="#([^"]*)"/g)) if (!ids.has(to)) throw new Error(`Nothing on the page is called #${to}`);
  return { parts: html, contents: contents(all) };
}

/** @returns {import('vite').Plugin} */
export function planPage() {
  return {
    name: 'plan-page',
    configureServer(server) {
      const docs = fileURLToPath(new URL('docs/masterplan', root));
      server.watcher.add(docs);
      server.watcher.on('change', (file) => file.startsWith(docs) && server.ws.send({ type: 'full-reload' }));
    },
    transformIndexHtml: {
      order: 'pre',
      handler(html, { filename }) {
        if (!filename.replaceAll('\\', '/').endsWith('/plan/index.html')) return html;
        const made = planHtml();
        return html.replace('<!--contents-->', () => made.contents).replace('<!--parts-->', () => made.parts);
      },
    },
  };
}
