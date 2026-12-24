import { lang, tr } from '../i18n';

/** The page itself is written in Swedish. This puts its few texts in the language that was chosen. */
export function dressPage(): void {
  document.documentElement.lang = lang;
  const label = (id: string, text: string) => document.getElementById(id)?.setAttribute('aria-label', text);
  label('gameCanvas', tr`Schaktet`);
  label('title-screen', tr`Startskärm`);
  label('lab-screen', tr`Basen`);
  label('codex-screen', tr`Arkivet`);
  label('settings-screen', tr`Inställningar`);
  label('levelup-modal', tr`Välj mutation`);
  label('outpost-modal', tr`Utpost`);
  label('gameover-modal', tr`Rapport`);
  label('reward-showcase', tr`Belöning`);
  label('toasts', tr`Meddelanden`);
  const skip = document.querySelector('#ident button');
  if (skip) skip.textContent = tr`Hoppa över`;
}
