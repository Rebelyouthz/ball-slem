import { upgradeById, type MetaUpgradeDef } from './catalog/MetaUpgrades';
import { levelPrice } from './Economy';

/** Plan only the missing ranks. Shared roots are paid once even on a fork. */
export function genePath(goal: MetaUpgradeDef, owned: Record<string,number>) {
  const ranks=new Map<string,number>();
  function visit(m: MetaUpgradeDef, level:number) {
    if (level <= (owned[m.id]??0) || level <= (ranks.get(m.id)??0)) return;
    for (const [id,needed] of m.needs) visit(upgradeById(id)!,needed);
    ranks.set(m.id,level);
  }
  visit(goal,1);
  let cost=0;
  const steps=Array.from(ranks,([id,rank])=>{
    const def=upgradeById(id)!;
    for(let i=owned[id]??0;i<rank;i++) cost+=levelPrice(def.baseCostGold,def.costGrowth,i);
    return {id,rank};
  });
  return {goal,steps,cost};
}
