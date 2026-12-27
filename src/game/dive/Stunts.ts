import { best } from '../../rpg/Emblems';
import { stuntCount, stuntRanks } from '../../rpg/StuntMastery';
import { BANK_SECONDS } from '../Parry';
import { rpg } from '../../rpg/Progression';
import { slimeware } from '../../slimeware/SlimewareSystem';
import { bus } from '../../core/EventBus';
import { fx } from '../../core/ParticlePool';
import { tr } from '../../i18n';
import { saveStore } from '../../rpg/SaveStore';
import type { GameSimulation } from '../GameSimulation';

export const stunts = [
  { id: 'hats', name: tr`Tre i rad`, goal: tr`Studsa på tre olika huvuden utan markkontakt.`, color: '#55f4bd', mood: 'cheeky' },
  { id: 'crown', name: tr`Kronjuvelen`, goal: tr`Gör två perfekta stampar i rad på olika huvuden utan att landa. Tryck på hopp precis före varje träff.`, color:'#ffd467', mood:'smug' },
  { id: 'wall', name: tr`Vägglus`, goal: tr`Sparka från väggen och landa på ett huvud.`, color: '#7fdcff', mood: 'menace' },
  { id: 'knock', name: tr`Störningsjouren`, goal: tr`Hoppa upp i undersidan av en avsats så att en stående fiende ovanpå välter.`, color: '#ffcf6d', mood: 'smug' },
  { id: 'bank', name: tr`Vallskott`, goal: tr`Sparka ifrån väggen eller studsa mot den efter en sving. Parera ett skott i luften inom en sekund, före nästa lina.`, color: '#67ffed', mood: 'smug' },
  { id: 'catch', name: tr`Vådaskott`, goal: tr`Håll uppåt och gör två lufttrick. Fånga vapnet och träffa med första salvan före landning.`, color: '#70ebff', mood: 'cocky' },
  { id: 'yoyo', name: tr`Jojo`, goal: tr`Svinga över ett huvud, släpp när guldringen syns och studsa tillbaka på samma huvud.`, color: '#ffde78', mood: 'smug' },
  { id: 'hook', name: tr`Tandtråd`, goal: tr`Välj Kroken. Sikta på en fiende med linan och studsa på samma huvud för ritningen till Käftsmäll.`, color: '#c4f963', mood: 'puffed' },
  { id: 'shave', name: tr`Gratis frisyr`, goal: tr`Dasha nedåt inom en kroppslängd från sågtaket.`, color: '#ffac79', mood: 'wince' },
  { id: 'blade', name: tr`Returporto`, goal: tr`Volt-9 + Krokben + Orbitala sågar. Träffa på återvägen efter ett perfekt linsläpp.`, color: '#d3a7ff', mood: 'smug' },
  { id: 'pulse', name: tr`Hjärtstartare`, goal: tr`Hoppa på ett hjärtslag och landa på en fiende.`, color: '#ff93bf', mood: 'stars' },
  { id: 'office', name: tr`Huvudkontoret`, goal: tr`Släpp den gyllene linan och studsa på ett huvud innan du landar, tar skada eller fäster en ny lina.`, color: '#fff090', mood: 'triumph' },
  { id: 'jury', name: tr`Hängande jury`, goal: tr`Parera ett skott medan du svingar i linan.`, color: '#b5c5ff', mood: 'cool' },
  { id: 'letter', name: tr`Dött brev`, goal: tr`Fäll en fiende med ett skott du parerat.`, color: '#ffacac', mood: 'evil' },
  { id: 'grin', name: tr`Gapa stort`, goal: tr`Käftsmäll · Fånga löständerna i luften efter bettet, innan du landar eller fäster en ny lina.`, color: '#ff91a9', mood: 'cheeky' },
  { id: 'train', name: tr`Spöktåget`, goal: tr`Fäst linan i tre olika lyktor i schaktet. Släpp perfekt nära en fiende så spöktåget träffar.`, color: '#78ffdc', mood: 'evil' },
  { id: 'rites', name: tr`Sista smörjelsen`, goal: tr`Sista viljan · Träffa en fiende eller boss med urnan under sista sekunden.`, color: '#ceff77', mood: 'scared' },
  { id: 'sitter', name: tr`Betalt och klart`, goal: tr`Vårdnadstvist · Studsa på din klon och fånga den kastade räkningen innan du landar.`, color: '#ffc796', mood: 'phew' },
  { id: 'late', name: tr`Förseningsavgift`, goal: tr`Lånad framtid · Träffa en fiende med ekot efter att skottet passerat guldstrecket.`, color: '#ccb0ff', mood: 'smug' },
  { id: 'haul', name: tr`Stortrålarn`, goal: tr`Bläckfisk · Dra in två föremål med samma kast. De får nå dig efter släppet.`, color: '#62f5cc', mood: 'rich' },
  { id: 'twins', name: tr`Delad grav`, goal: tr`Efterskalv · Träffa två fiender med samma andra våg.`, color: '#ffac64', mood: 'evil' },
  { id: 'boiler', name: tr`Het gunga`, goal: tr`Tryckkokare · Skjut ett laddat skott i luften medan linan sitter fast.`, color: '#f5aeff', mood: 'cocky' },
  { id: 'second', name: tr`Andra utlåtandet`, goal: tr`Nödhud · Parera ett skott inom fem sekunder efter att huden spruckit.`, color: '#ffa6c8', mood: 'phew' },
  { id: 'wake', name: tr`Gravfrid störd`, goal: tr`Dasha genom din gamla klump. Smällen gör dubbel stampskada och löser upp skott i närheten.`, color:'#ffce73', mood:'evil' },
  { id: 'group', name: tr`Grupprabatt`, goal: tr`Skrotmagnet + Gravsten · Stampa med 8 skrot och träffa tre olika fiender med samma hjul.`, color: '#ffc673', mood: 'weary' },
] as const;
export type Stunt = typeof stunts[number]['id'];

export const stuntCards = { haul: 'k12', twins: 'e12', boiler: 'b12', second: 'v12', group: 'e7' } as const;
export type CardStunt = keyof typeof stuntCards;
export function stuntCard(id?: Stunt) {
  return id && Object.hasOwn(stuntCards, id) ? stuntCards[id as CardStunt] : undefined;
}

const stuntItems: Partial<Record<Stunt,string>> = {
  crown:'medal_gold', bank:'core_sandevistan', wake:'st_remains', rites:'wet_eulogy', sitter:'wet_mitosis', late:'rel_chrono_re', train:'pr_lantern', grin:'wet_chatter',
};

export function stuntArt(id:Stunt) {
  return stuntItems[id] ?? (stuntCard(id) ? 'medal_' + id : undefined);
}

export type StuntLog = Partial<Record<Stunt,{count:number; depth:number; first:boolean; target:boolean; points?:number}>>;

export function trackStunt(id:string) {
  const match=stunts.find(s=>s.id===id);
  if(!match)return;
  const data=saveStore.data;
  data.stuntTarget=data.stuntTarget===id ? undefined : match.id;
  saveStore.save();
}

export function stuntRecap(log:StuntLog){
  const entries=stunts.flatMap(def=>{
    const row=log[def.id];
    return row && Number.isSafeInteger(row.count) && row.count>0 && Number.isFinite(row.depth) ? [{def,...row,points:row.points ?? Number(row.first)}] : [];
  }).sort((a,b)=>Number(b.target)-Number(a.target) || Number(b.first)-Number(a.first) || a.depth-b.depth);
  return {
    entries,
    total:entries.reduce((n,r)=>n+r.count,0),
    points:entries.reduce((sum, r) => sum + r.points, 0),
    target:stunts.find(s=>s.id===saveStore.data.stuntTarget),
  };
}

export function eligible(sim: GameSimulation): boolean {
  return !sim.home && !sim.isDailyRun && !sim.race && sim.checkpointPhase !== 'lab_intro';
}

export function armBank(sim: GameSimulation) {
  if (eligible(sim)) sim.tricks.flight.bankUntil = sim.time + BANK_SECONDS;
}

/** Stunts are profile discoveries, never damage or extra currency in a ranked dive. */
export function awardStunt(sim: GameSimulation, id: Stunt, x: number, y: number) {
  if (!eligible(sim)) return;
  const counts = saveStore.data.stunts ??= {};
  const def = stunts.find(s => s.id === id)!;
  const target=saveStore.data.stuntTarget===id;
  const count = Math.min(Number.MAX_SAFE_INTEGER, stuntCount(counts[id]) + 1);
  const first = count === 1;
  const rank = stuntRanks.find(r => count === r.at);
  const row=sim.stuntLog[id] ??= {count:0,depth:Math.max(0,Math.floor(sim.depth)),first,target,points:0};
  // Older suspended runs only recorded "first". Preserve that discovery on resume.
  row.points ??= Number(row.first);
  row.count++;
  if (rank) row.points++;
  counts[id] = count;
  best('ms-helaboken', stunts.filter((s) => stuntCount(counts[s.id])).length);
  if(target){
    row.target=true;
    delete saveStore.data.stuntTarget;
  }
  const blueprint = id==='hook' && !slimeware.hasBlueprint('wet_chatter');
  if (blueprint) {
    slimeware.blueprints.add('wet_chatter');
    rpg.runBlueprintsFound.push(slimeware.getImplant('wet_chatter').name);
    saveStore.save();
    bus.emit('slimeware:updated',undefined);
  }
  const medal = stuntArt(id) ?? (blueprint ? 'wet_chatter' : undefined);
  if (blueprint || target || (rank && (medal || !first))) {
    bus.emit('stunt:done',{name:def.name,color:first ? def.color : rank?.color ?? def.color,mood:def.mood,
      rank:!first ? rank?.name : undefined,first,medal,target,blueprint});
  }
  saveStore.saveSoon();
  fx.spawnShockwave(x, y, def.color, 94, .29);
  return def;
}

/** One flight can contain several setups, but each is consumed on the next real head. */
export function stompStunts(sim: GameSimulation, target: object, x: number, y: number, perfect=false) {
  // A daily draft can grant Skull Punch. Count targets without writing to the profile.
  const record = eligible(sim);
  if (!record && !sim.isDailyRun) return;
  const air = sim.tricks.flight;
  const before = air.heads.size;
  air.heads.add(target);
  const count = air.heads.size;
  const fresh = count !== before;
  if (!record) return { count, fresh, badge: undefined };
  if (count > (saveStore.data.bestHeadRun ?? 0)) {
    saveStore.data.bestHeadRun = count;
    saveStore.saveSoon();
  }
  let badge;
  if (air.goldenRelease) badge = awardStunt(sim, 'office', x, y);
  air.goldenRelease = false;
  if (air.hooked === target && sim.time <= air.hookUntil) badge = awardStunt(sim, 'hook', x, y);
  if (air.wall) badge = awardStunt(sim, 'wall', x, y);
  if (air.pulse) badge = awardStunt(sim, 'pulse', x, y);
  if (fresh && count===2 && sim.tank.secondHead && sim.player.dashCdTimer>0) {
    sim.player.dashCdTimer=Math.max(0,sim.player.dashCdTimer-sim.tank.secondHead);
    fx.spawnParticles(x,y,7,'#ffc156',185,4,270);
  }
  if (fresh && count === 3) badge = awardStunt(sim, 'hats', x, y);
  if (air.yoyo.bounce(target, sim.player.x, sim.time)) badge = awardStunt(sim, 'yoyo', x, y);
  // The actual previous impact matters. Bonus flip steps and repeated boss hits cannot supply a second head.
  if (perfect && !air.crowned && air.lastPerfect && air.lastPerfect!==target) {
    air.crowned=true;
    sim.tricks.crownAt=sim.time;
    badge=awardStunt(sim,'crown',x,y);
  }
  air.lastPerfect=perfect ? target : null;
  air.wall = air.pulse = false;
  air.hooked = null;
  return { count, fresh, badge };
}

/** All pellets, ricochets and clones in one trigger pull share one attempt. */
export function catchVolley(sim: GameSimulation): object | undefined {
  const air = sim.tricks.flight;
  if (!air.catchTime || sim.player.onGround || !eligible(sim)) return;
  air.catchTime = 0;
  return air.volley = {};
}

export function catchHit(sim: GameSimulation, volley: object | undefined, target: { x:number; y:number; isHoloDummy?:boolean }): void {
  if (!volley || target.isHoloDummy || sim.tricks.flight.volley !== volley) return;
  sim.tricks.flight.volley = undefined;
  const badge = awardStunt(sim, 'catch', target.x, target.y);
  if (!badge) return;
  sim.player.mood = badge.mood;
  sim.player.moodTimer = .67;
  fx.spawnText(target.x, target.y - 46, badge.name, badge.color, 16);
}

export function cardStunt(sim: GameSimulation, id: CardStunt, x: number, y: number) {
  const badge = awardStunt(sim, id, x, y);
  if (!badge) return;
  sim.player.mood = badge.mood;
  sim.player.moodTimer = .7;
  fx.spawnParticles(x, y, 9, badge.color, 170, 3.2, 245, false, -Math.PI / 2, 2.4, true);
  fx.spawnText(x, y - 64, badge.name, badge.color, 17);
}
