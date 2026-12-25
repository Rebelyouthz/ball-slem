import { expect, it } from 'vitest';
import { fitButtonArc, resolveLayout, type PadSpace } from '../src/input/TouchLayout';

const space: PadSpace = {
  width:390, height:760, em:8,
  keys:{jump:{x:343,y:573,r:36},dash:{x:45,y:579,r:31},grapple:{x:215,y:685,r:31},chrono:{x:141,y:605,r:28}},
};

it('places button centres in the new safe area, retaining all other authored positions',()=>{
  const map={jump:{x:.65,y:.55}};
  const next=resolveLayout(space,map)!;
  expect(next.jump.x).toBeCloseTo(253.5);
  expect(next.dash).toEqual(space.keys.dash);
  expect(resolveLayout({...space,width:420},map)!.jump.x).toBeCloseTo(273);
  expect(space.keys.jump.x).toBe(343);
});

it('rejects inaccessible layouts including collisions with sticks and existing controls',()=>{
  for (const [x,y] of [[.02,.5],[.55,.09],[.9,1],[.18,.92],[.82,.9],[.12,.76],[NaN,.7]]) {
    expect(resolveLayout(space,{jump:{x,y}})).toBeNull();
  }
  expect(resolveLayout(space,{jump:{x:.5,y:.6},dash:{x:.55,y:.6}})).toBeNull();
});

it('keeps an existing custom button in the new Dash slot without rewriting the save',()=>{
  const arc={...space,keys:{...space.keys,dash:{x:235,y:578,r:31}}};
  const saved={jump:{x:235/390,y:578/760}};
  expect(resolveLayout(arc,saved)).toBeNull();
  const fitted=fitButtonArc(arc,saved,'portrait');
  const next=resolveLayout(fitted,saved)!;
  expect(next.jump.x).toBeCloseTo(235);
  expect(next.dash.x).toBeCloseTo(44.6);
  expect(fitButtonArc(arc,{},'portrait')).toBe(arc);
  expect(fitButtonArc(arc,{...saved,dash:{x:.5,y:.6}},'portrait')).toBe(arc);
  expect(arc.keys.dash.x).toBe(235);
});
