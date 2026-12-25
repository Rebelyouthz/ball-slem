import { grade } from '../../rpg/Grade';
import { getSkillStatLines } from '../../rpg/StatLines';
import { statList } from '../html';
import { tr } from '../../i18n';
import { rpg } from '../../rpg/Progression';
import { RELIC_CATALOG, TAG_SET_BONUSES } from '../../rpg/catalog/Relics';
import { SKILL_NODES } from '../../rpg/catalog/Skills';
import { art, mutationArt, tagArt } from '../Art';

/** What Vex has picked up during this dive, as rows of small pictures. */
export function loadoutStrip(): string {
  const skills = SKILL_NODES.filter((n) => rpg.unlockedSkills.has(n.id));
  const relics = rpg.relics.map((id) => RELIC_CATALOG.find((r) => r.id === id)!).filter(Boolean);
  const sets = TAG_SET_BONUSES.map((t) => ({ ...t, n: rpg.countTag(t.tag) })).filter((t) => t.n > 0);
  if (!skills.length && !relics.length) return '';
  return `<div class="loadout">
    ${skills.length ? `<div><h4>${tr`Mutationer`}</h4><ul>${skills.map((n) => `<li class="mini mini--card" style="--accent:${n.color};${mutationArt(n)}" title="${n.name}"></li>`).join('')}</ul></div>` : ''}
    ${skills.length ? `<details class="loadout-details"><summary data-nav="my-cards">${tr`Kortens grader och effekter`}</summary>${skills.map(n=>{
      const g=grade(n.id,rpg.variant(n.id));
      return `<article><b>${n.name}</b> <span style="color:${g.color}">${g.label}</span>${statList(getSkillStatLines(n))}</article>`;
    }).join('')}</details>` : ''}
    ${relics.length ? `<div><h4>${tr`Reliker`}</h4><ul>${relics.map((r) => `<li class="mini" style="--accent:${r.color}" title="${r.name}">${art(r.id)}</li>`).join('')}</ul></div>` : ''}
    ${sets.length ? `<div><h4>${tr`Set`}</h4><ul>${sets.map((t) => `<li class="mini mini--set${t.n >= 2 ? ' is-on' : ''}" style="--accent:${t.color}" title="${t.n >= 4 ? t.tier4 : t.tier2}">${tagArt(t.tag)}<b class="num">${Math.min(4, t.n)}/4</b></li>`).join('')}</ul></div>` : ''}
  </div>`;
}
