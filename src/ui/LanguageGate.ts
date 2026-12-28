import hello from '../assets/brand/vex-hello.webp';
import { chooseLang, chosenLang, DEFAULT_LANG, type Lang } from '../i18n/choice';

const CHOICES: readonly { lang: Lang; hi: string; name: string }[] = [
  { lang: 'en', hi: 'Hi!', name: 'English' },
  { lang: 'sv', hi: 'Hej!', name: 'Svenska' },
];

/** The first question of all: English, unless somebody wants it in Swedish. */
export function askLanguage(): Promise<void> {
  return new Promise((done) => {
    const box = document.createElement('dialog');
    box.id = 'language';
    box.setAttribute('aria-label', 'Language / Språk');
    box.innerHTML = `
      <img src="${hello}" alt="" width="640" height="640" fetchpriority="high">
      <div class="language__choices">${CHOICES.map((c) => `<button type="button" lang="${c.lang}" data-lang="${c.lang}"${c.lang === (chosenLang() ?? DEFAULT_LANG) ? ' autofocus' : ''}><small aria-hidden="true">${c.hi}</small><b>${c.name}</b></button>`).join('')}</div>`;
    document.body.append(box);
    const buttons = [...box.querySelectorAll('button')];
    let gone = false;

    const pick = (lang: Lang) => {
      if (gone) return;
      gone = true;
      removeEventListener('keydown', arrows);
      chooseLang(lang);
      box.classList.add('is-leaving');
      setTimeout(() => {
        box.remove();
        done();
      }, matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 260);
    };
    const step = (by: number) => {
      const i = buttons.indexOf(document.activeElement as HTMLButtonElement);
      buttons[(i + by + buttons.length) % buttons.length].focus();
    };
    const arrows = (e: KeyboardEvent) => {
      if (e.key === 'ArrowRight' || e.key === 'ArrowDown') step(1);
      else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') step(-1);
    };
    addEventListener('keydown', arrows);
    box.addEventListener('click', (e) => {
      const lang = (e.target as Element).closest<HTMLElement>('[data-lang]')?.dataset.lang;
      if (lang) pick(lang as Lang);
    });
    // There is nothing behind it to go back to. A second Esc in a row cannot be held back everywhere, so it opens again.
    box.setAttribute('closedby', 'none');
    box.addEventListener('cancel', (e) => e.preventDefault());
    box.addEventListener('close', () => !gone && box.showModal());

    // A handheld with nothing but sticks and buttons has to get past this too.
    let held = true;
    const pad = () => {
      if (gone) return;
      requestAnimationFrame(pad);
      const p = navigator.getGamepads?.().find((g) => g?.connected);
      if (!p) return;
      const side = (p.buttons[15]?.pressed || p.axes[0] > 0.6 ? 1 : 0) - (p.buttons[14]?.pressed || p.axes[0] < -0.6 ? 1 : 0);
      const ok = !!p.buttons[0]?.pressed;
      if (!held && side) step(side);
      else if (!held && ok) (document.activeElement as HTMLElement).click();
      held = !!side || ok;
    };
    requestAnimationFrame(pad);

    box.showModal();
  });
}
