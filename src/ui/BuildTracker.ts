import type { GameSimulation } from '../game/GameSimulation';
import { wildStatus } from './WildBook';
import { tr } from '../i18n';
import { buildGoal, buildPath, trackBuild, wildGoal } from '../rpg/Build';
import { mutationArt } from './Art';

export function buildTracker(source: Iterable<string>, owned?: ReadonlySet<string>, sim?: GameSimulation): string {
  const current = buildPath(source);
  const { cards, missing, count } = buildGoal(owned ?? new Set());
  if (!cards.length && !current.length) return '';
  const same = cards.length === current.length && current.every(n => cards.includes(n));
  const title = owned && !missing.length ? tr`Kortmålet klart` : tr`Kortmål`;
  return `<section class="build-track">
    ${sim ? wildStatus(sim) : ''}
    ${cards.length ? `<div class="build-status" role="status">
      <strong>★ ${title} ${owned ? count + "/" + cards.length : ''}</strong>
      <div class="build-path">${cards.map(n => `<span class="build-step${owned?.has(n.id) ? ' collected' : ''}">
        <i class="mini--card" style="--accent:${n.color};${mutationArt(n)}"></i>
        ${owned?.has(n.id) ? '✓ ' : ''}${n.name}</span>`).join('')}</div>
    </div>` : ''}
    <div class="build-actions">
      ${current.length && !same ? `<button type="button" class="btn" data-act="build-pin" data-nav="build-pin">
        ${cards.length ? tr`Byt till dessa kort` : owned ? tr`Följ dessa kort` : tr`Följ senaste dyket`}</button>` : ''}
      ${cards.length ? `<button type="button" class="btn" data-act="build-clear" data-nav="build-clear">${wildGoal() ? tr`Sluta följa bygget` : tr`Sluta följa kort`}</button>` : ''}
    </div>
    <small>${tr`Stjärnor markerar kort i vanliga dyk. Oddsen ändras inte.`}</small>
  </section>`;
}

export function changeBuild(root: HTMLElement, act: string, source: Iterable<string>, owned?: ReadonlySet<string>) {
  const panel = root.querySelector<HTMLElement>('.build-track');
  if (!panel) return;
  trackBuild(act === 'build-pin' ? source : []);
  panel.outerHTML = buildTracker(source, owned);
  root.querySelector('.build-actions')?.scrollIntoView({block:'nearest', behavior:'instant'});
}
