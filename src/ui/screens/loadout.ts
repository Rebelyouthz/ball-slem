import { pairs, type PairId } from '../../rpg/CardPairs';
import type { Mutations } from '../../game/dive/Mutations';
import { TRICKS } from '../../game/Tricks';
import { grade } from '../../rpg/Grade';
import { getSkillStatLines } from '../../rpg/StatLines';
import { statList } from '../html';
import { tr } from '../../i18n';
import { RELIC_ROOM, rpg } from '../../rpg/Progression';
import { RELIC_CATALOG, TAG_SET_BONUSES } from '../../rpg/catalog/Relics';
import { SKILL_NODES } from '../../rpg/catalog/Skills';
import { art, mutationArt, tagArt } from '../Art';

/** What Vex has picked up during this dive, as rows of small pictures. */
export function loadoutStrip(m: Mutations, regular: boolean, time: number, ended = false, died = false): string {
  const skills = SKILL_NODES.filter((n) => rpg.unlockedSkills.has(n.id));
  const relics = rpg.relics.map((id) => RELIC_CATALOG.find((r) => r.id === id)!).filter(Boolean);
  const sets = TAG_SET_BONUSES.map((t) => ({ ...t, n: rpg.countTag(t.tag) })).filter((t) => t.n > 0);
  if (!skills.length && !relics.length) return '';
  const epitaph = !ended || !died ? '' : relics.length === RELIC_ROOM
    ? tr`Full väska. Tom puls.`
    : rpg.beacon === 'spent' ? tr`Kaelen hälsar att garantin gällde en återupplivning.`
    : relics.length ? tr`Gruvan behåller relikerna. Du får behålla dödsattesten.`
    : tr`Obduktionen är klar. Vi hittade inga ben den här gången heller.`;
  return `<div class="loadout${ended ? ' loadout--ended' : ''}">
    <header class="loadout__scope">${ended ? tr`Förra dyket · reliker och dykkort har förbrukats` : tr`Reliker och dykkort gäller bara i det här dyket`}
      ${epitaph ? `<small>${epitaph}</small>` : ''}</header>
    ${skills.length ? `<div><h4>${tr`Mutationer`}</h4><ul>${skills.map((n) => `<li class="mini mini--card" style="--accent:${n.color};${mutationArt(n)}" title="${n.name}"></li>`).join('')}</ul></div>` : ''}
    ${regular ? pairs.filter(p=>p.cards.every(c=>rpg.hasSkill(c))).map(p=>
      `<div class="pair-result"><b style="color:${p.color}">${p.name} · ${pairStatus(p.id,m,time)}</b><p>${p.effect}</p></div>`
    ).join('') : ''}
    ${skills.length ? `<details class="loadout-details"><summary data-nav="my-cards">${tr`Kortens grader och effekter`}</summary>${skills.map(n=>{
      const g=grade(n.id,rpg.variant(n.id));
      const status = cardStatus(n.id, m);
      return `<article style="--accent:${g.color}">
        <div class="mini--card" style="${mutationArt(n)}" aria-hidden="true"></div>
        <div><b>${n.name}</b> <span style="color:${g.color}">${g.label}</span>
          ${statList(getSkillStatLines(n))}
          ${status ? `<p class="card-status">${status}</p>` : ''}
        </div></article>`;
    }).join('')}</details>` : ''}
    ${relics.length ? `<div><h4>${tr`Reliker`}</h4><ul>${relics.map((r) => `<li class="mini" style="--accent:${r.color}" title="${r.name}">${art(r.id)}</li>`).join('')}</ul></div>` : ''}
    ${sets.length ? `<div><h4>${tr`Set`}</h4><ul>${sets.map((t) => `<li class="mini mini--set${t.n >= 2 ? ' is-on' : ''}" style="--accent:${t.color}" title="${t.n >= 4 ? t.tier4 : t.tier2}">${tagArt(t.tag)}<b class="num">${Math.min(4, t.n)}/4</b></li>`).join('')}</ul></div>` : ''}
  </div>`;
}

/** Use catalogue names only. A resumed trick ID may come from an older save. */
export function cardStatus(id: string, m: Mutations): string {
  const { reeled, hits, volleys } = m.tally;
  switch (id) {
    case 'k12': return tr`Indragna föremål · ${reeled}`;
    case 'e12': return tr`Vågträffar · ${hits}`;
    case 'v12': return m.rindUsed ? tr`Förbrukad i detta dyk` : tr`Skyddet är kvar`;
    case 'b12': {
      const moves = m.pressure.map(key => TRICKS.find(t => t.id === key)?.name).filter(Boolean);
      const state = m.pressure.length === 3 ? tr`Skottet är laddat` : tr`Olika trick · ${m.pressure.length}/3`;
      return [tr`Laddade skott avfyrade · ${volleys}`, state, moves.join(' + ')].filter(Boolean).join('<br>');
    }
    default: return '';
  }
}

function pairStatus(id:PairId, m:Mutations, time:number) {
  if (id === 'stitch') {
    if (m.stitched) return tr`Lagningen håller`;
    if (m.pairHits.stitch) return tr`Lagningen sprack`;
    if (!m.rindUsed) return tr`Väntar på Nödhud`;
    return m.comebackUntil>=time ? tr`Väntar på parering`+' · '+Math.ceil(m.comebackUntil-time)+' s' : tr`För sent att laga`;
  }
  if(id==='interest')return tr`Vallskott · ${m.pairHits.interest??0}`;
  if(id==='fairy')return tr`Leveranser · ${m.pairHits.fairy??0}`;
  if(id==='toll'){
    const state=m.toll===3?tr`Myntsköld klar`:tr`Mynt ${m.toll}/3`;
    return state+' · '+tr`Skott i retur ${m.pairHits.toll??0}`;
  }
  const hits = tr`Träffar`+' '+(m.pairHits[id] ?? 0);
  if(id==='snap' && time<m.snapUntil)return hits+' · '+tr`Dasha!`+' '+(m.snapUntil-time).toFixed(1)+' s';
  return id === 'shark' ? hits+' · '+(m.bait ? tr`Betet är klart` : tr`Dra in ett föremål`) : hits;
}
