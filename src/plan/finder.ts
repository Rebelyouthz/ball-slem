import { go, parts } from './lift';

interface Line {
  el: HTMLElement;
  text: string;
  folded: string;
  /** Where it stands, for the small text under the hit. */
  place: string;
  head: boolean;
}

/** Lower case and without dots and accents, letter for letter, so that places in the text stay the same. */
const fold = (s: string): string => [...s].map((c) => (c.length > 1 ? c : c.normalize('NFD')[0].toLowerCase())).join('');
const safe = (s: string): string => s.replace(/[&<>]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' })[c]!);
const MOST = 60;

/** Searches the whole plan as one types. The list of lines is made the first time somebody looks for something. */
export class Finder {
  private dialog = document.getElementById('finder') as HTMLDialogElement;
  private input = document.getElementById('find') as HTMLInputElement;
  private list = document.getElementById('found')!;
  private count = document.getElementById('found-count')!;
  private lines: Line[] = [];
  private hits: Line[] = [];

  constructor() {
    document.getElementById('open-finder')!.addEventListener('click', () => this.open());
    document.getElementById('close-finder')!.addEventListener('click', () => this.dialog.close());
    document.getElementById('find-form')!.addEventListener('submit', (e) => {
      e.preventDefault();
      if (this.hits.length) this.visit(0);
    });
    this.input.addEventListener('input', () => this.search());
    this.dialog.addEventListener('click', (e) => {
      if (e.target === this.dialog) return this.dialog.close();
      const link = (e.target as Element).closest<HTMLElement>('[data-hit]');
      if (!link) return;
      e.preventDefault();
      this.visit(Number(link.dataset.hit));
    });
    this.dialog.addEventListener('keydown', (e) => {
      if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
      const all = [this.input, ...this.list.querySelectorAll<HTMLElement>('a')];
      const next = all[all.indexOf(document.activeElement as HTMLElement) + (e.key === 'ArrowDown' ? 1 : -1)];
      e.preventDefault();
      next?.focus();
    });
  }

  open(): void {
    if (this.dialog.open) return;
    if (!this.lines.length) this.read();
    this.dialog.showModal();
    this.input.select();
    if (!this.input.value) this.count.textContent = `${this.lines.length} rader att leta i.`;
  }

  private read(): void {
    for (const part of parts) {
      const blocks = part.querySelectorAll<HTMLElement>('h1, h2, h3, h4, .body p:not(.also), .sec p, .points li, .steps li, .list li, .bits li, tbody tr, .film li, .moves li li, .facts > div, blockquote, .week li, pre');
      for (const el of blocks) {
        if (el.closest('.notes, .ask__pick, .drops, .grow') || el.parentElement!.closest('tr, blockquote, .steps li, .list li')) continue;
        const text = (el.tagName === 'TR' ? [...el.children].map((c) => c.textContent!.trim()).filter(Boolean).join(' · ') : el.innerText || el.textContent!).replace(/\s+/g, ' ').trim();
        if (text.length < 2) continue;
        const head = el.closest('.sec')?.querySelector('h2, h3');
        this.lines.push({ el, text, folded: fold(text), place: [part.dataset.short, head && head !== el ? head.textContent!.trim() : ''].filter(Boolean).join(' · '), head: /^H\d/.test(el.tagName) });
      }
    }
  }

  private search(): void {
    const words = fold(this.input.value).split(/\s+/).filter(Boolean);
    const found = words.length ? this.lines.filter((l) => words.every((w) => l.folded.includes(w))) : [];
    // Headings first, then lines where the words begin a word.
    const begins = (l: Line) => words.every((w) => new RegExp(`(^|[^\\p{L}])${w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}`, 'u').test(l.folded));
    const rank = new Map(found.map((l) => [l, (l.head ? 0 : 2) + (begins(l) ? 0 : 1)]));
    this.hits = found.sort((a, b) => rank.get(a)! - rank.get(b)!).slice(0, MOST);
    this.count.textContent = !words.length ? '' : !found.length ? 'Inget hittat. Prova ett annat ord.' : found.length > MOST ? `${found.length} träffar. De ${MOST} bästa visas.` : `${found.length} ${found.length === 1 ? 'träff' : 'träffar'}`;
    this.list.innerHTML = this.hits
      .map((l, i) => `<li><a href="#" data-hit="${i}" data-nav><${l.head ? 'b' : 'span'}>${this.mark(l, words, l.head ? 90 : 150)}</${l.head ? 'b' : 'span'}><small>${safe(l.place)}</small></a></li>`)
      .join('');
    this.list.scrollTop = 0;
  }

  /** The part of a line where the words are, with the words marked. */
  private mark(line: Line, words: string[], length: number): string {
    const first = Math.min(...words.map((w) => line.folded.indexOf(w)));
    const from = Math.max(0, first - length / 3);
    const start = from ? line.text.indexOf(' ', from) + 1 : 0;
    const folded = line.folded.slice(start, start + length);
    const text = line.text.slice(start, start + length);
    let out = '';
    for (let i = 0; i < text.length; ) {
      const word = words.find((w) => folded.startsWith(w, i));
      out += word ? `<mark>${safe(text.slice(i, i + word.length))}</mark>` : safe(text[i]);
      i += word?.length ?? 1;
    }
    return `${start ? '… ' : ''}${out}${start + length < line.text.length ? ' …' : ''}`;
  }

  private visit(i: number): void {
    const { el } = this.hits[i];
    const words = fold(this.input.value).split(/\s+/).filter(Boolean);
    this.dialog.close();
    go(el, { quiet: true, dy: -24 });
    this.light(el, words);
  }

  /** Marks the words on the page without touching the page. */
  private light(el: HTMLElement, words: string[]): void {
    if (!('highlights' in CSS)) return;
    const ranges: Range[] = [];
    const walk = document.createTreeWalker(el, NodeFilter.SHOW_TEXT);
    for (let node = walk.nextNode(); node; node = walk.nextNode()) {
      const folded = fold(node.nodeValue!);
      for (const w of words) {
        for (let at = folded.indexOf(w); at >= 0; at = folded.indexOf(w, at + w.length)) {
          const range = new Range();
          range.setStart(node, at);
          range.setEnd(node, at + w.length);
          ranges.push(range);
        }
      }
    }
    CSS.highlights.set('found', new Highlight(...ranges));
  }
}
