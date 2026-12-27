import { keep, saved } from './store';

const box = document.getElementById('answers') as HTMLTextAreaElement;
const parts = [...document.querySelectorAll<HTMLElement>('.part')];

/** What was answered and thought, as text to paste into the chat. */
function compose(): string {
  const answers = [...document.querySelectorAll<HTMLElement>('.ask')].map((ask, i) => {
    const mine = saved.asks[ask.dataset.ask!]?.trim();
    return `${i + 1}. ${ask.dataset.ask}\n   ${mine || `Som du föreslår: ${ask.dataset.else}`}`;
  });
  const thoughts = parts.flatMap((p) => (saved.notes[p.id]?.trim() ? [`${p.dataset.short}:\n${saved.notes[p.id].trim()}`] : []));
  return ['Mina svar om planen', answers.join('\n'), ...(thoughts.length ? ['Mina tankar', ...thoughts] : [])].join('\n\n');
}

async function copy(button: Element): Promise<void> {
  const tip = button.parentElement!.querySelector<HTMLElement>('.tip')!;
  box.value = compose();
  try {
    await navigator.clipboard.writeText(box.value);
    tip.textContent = 'Kopierat. Klistra in det i chatten.';
    setTimeout(() => (tip.textContent = ''), 5000);
  } catch {
    // Not allowed: show the text, marked and ready to copy by hand.
    button.closest('.notes')!.append(box);
    box.hidden = false;
    box.removeAttribute('aria-hidden');
    box.setAttribute('aria-label', 'Dina svar och tankar');
    box.select();
    tip.textContent = 'Texten är markerad. Kopiera den.';
  }
}

export function answers(): void {
  for (const note of document.querySelectorAll<HTMLTextAreaElement>('[data-notes]')) {
    note.value = saved.notes[note.dataset.notes!] ?? '';
    note.addEventListener('input', () => {
      saved.notes[note.dataset.notes!] = note.value;
      keep();
    });
  }
  for (const ask of document.querySelectorAll<HTMLElement>('.ask')) {
    const mine = ask.querySelector('textarea')!;
    const [agree, own] = ask.querySelectorAll<HTMLInputElement>('input');
    const id = ask.dataset.ask!;
    mine.value = saved.asks[id] ?? '';
    own.checked = !!mine.value;
    mine.hidden = !own.checked;
    ask.addEventListener('change', (e) => {
      // The text box tells of its changes when it is left. Only a choice may move the focus.
      if (e.target === mine) return;
      mine.hidden = !own.checked;
      if (own.checked) mine.focus();
      saved.asks[id] = agree.checked ? '' : mine.value;
      keep();
    });
    mine.addEventListener('input', () => {
      saved.asks[id] = mine.value;
      keep();
    });
  }
  // One of the two, never both, or a press would copy twice.
  if ('CommandEvent' in window) {
    document.addEventListener('command', (e) => {
      const { command, source } = e as Event & { command: string; source: Element };
      if (command === '--copy') void copy(source);
    }, { capture: true });
  } else {
    document.addEventListener('click', (e) => {
      const button = (e.target as Element).closest('[command="--copy"]');
      if (button) void copy(button);
    });
  }
}
