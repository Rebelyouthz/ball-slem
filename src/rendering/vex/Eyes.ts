import { type Burst, EYE_R, LAST_LOOK } from '../../game/dive/Burst';
import type { GelPalette } from './gel';
import { TAU } from './shared';

/** What is left of Vex for a moment: two eyes that look left, right, and then at whoever plays. */
export function drawEyes(ctx: CanvasRenderingContext2D, b: Burst, gel: GelPalette): void {
  const left = LAST_LOOK - b.t;
  const look = left < 0.35 ? 0 : Math.sin(b.t * 9) > 0 ? 1 : -1;
  const shut = left < 0.2 && left > 0.1;
  const [a, z] = b.eyes;
  // Even the soul needs a moment to notice its body is missing.
  if (b.t > 0.22) ghost(ctx, b, gel);
  if (b.snapped===undefined) {
    const length=Math.hypot(a.x-z.x,a.y-z.y);
    const sag=3+Math.max(0,1-length/85)*14;
    const x=(a.x+z.x)/2, y=(a.y+z.y)/2;
    const width=1.6+5*Math.max(0,1-length/85);
    ctx.save();
    ctx.lineCap='round';
    ctx.beginPath();
    ctx.moveTo(a.x,a.y);
    ctx.quadraticCurveTo(x,y+sag*2,z.x,z.y);
    ctx.strokeStyle=gel.deep;ctx.lineWidth=width+1.5;ctx.stroke();
    ctx.strokeStyle=gel.mid;ctx.lineWidth=width;ctx.stroke();
    ctx.strokeStyle=gel.rim;ctx.lineWidth=width*.32;ctx.stroke();
    ctx.fillStyle=gel.mid;
    ctx.beginPath();ctx.ellipse(x,y+sag+2,width*.64,width*.93,0,0,TAU);ctx.fill();
    ctx.fillStyle='#edfff1';ctx.beginPath();ctx.arc(x-1,y+sag+1,1,0,TAU);ctx.fill();
    ctx.restore();
  }
  for (const e of b.eyes) {
    const r = EYE_R;
    ctx.save();
    ctx.translate(e.x, e.y);
    if (e.still) {
      ctx.fillStyle='#04121e94';
      ctx.beginPath();ctx.ellipse(0,r,10,2.4,0,0,TAU);ctx.fill();
    }
    const squash = Math.max(e.squash??0, 1 - b.t * 3);
    ctx.translate(0,r*squash*.45);
    ctx.scale(1 + squash * 0.45, 1 - squash * 0.45);
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, TAU);
    const pearl=ctx.createRadialGradient(-3,-4,1,0,0,r);
    pearl.addColorStop(0,'#ffffff');pearl.addColorStop(.64,'#f1fff5');pearl.addColorStop(1,'#93b7bd');
    ctx.fillStyle = shut ? gel.mid : pearl;
    ctx.fill();
    ctx.lineWidth = 1.8;
    ctx.strokeStyle = gel.outline;
    ctx.stroke();
    if (shut || (e === z && left > 0.25 && left < 0.37)) {
      ctx.beginPath();
      ctx.moveTo(-r * 0.7, 0.5);
      ctx.quadraticCurveTo(0, 3.4, r * 0.7, 0.5);
      ctx.stroke();
    } else {
      if (!e.still) ctx.rotate(e.roll);
      const other=e===a?z:a;
      const meet=e.still && other.still && left>.35 && left<.72;
      const px = meet ? Math.sign(other.x-e.x)*3.2 : e.still ? look * 3 : 3.2;
      ctx.fillStyle = '#07130e';
      ctx.beginPath();
      ctx.arc(px, 0.4, 4.2, 0, TAU);
      ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(px - 1.4, -1.2, 1.4, 0, TAU);
      ctx.fill();
    }
    ctx.restore();
  }
}

/** A pocket-sized ghost tries to leave. Its halo drops over its eyes. */
function ghost(ctx: CanvasRenderingContext2D, b: Burst, gel: GelPalette): void {
  const t = (b.t - 0.22) / (LAST_LOOK - 0.22);
  const x = b.x + Math.sin(t * 7) * 14;
  const y = Math.max(98, b.y - 20 - 105 * t);
  const drop = Math.max(0, Math.min(1, (t - 0.58) * 7));
  ctx.save();
  ctx.translate(x, y);
  ctx.globalAlpha *= Math.min(0.9, t * 5, (1 - t) * 7);
  ctx.rotate(0.13 * Math.sin(t * 10));
  if (b.cause==='pancake') {
    // The ghost peels itself off the floor, then the halo flattens it again.
    const flat=Math.max(0,1-t*3.6)+.45*Math.max(0,1-Math.abs(t-.76)*9);
    ctx.scale(1+.6*flat,1-.75*flat);
  }
  ctx.lineWidth = 2;
  ctx.strokeStyle = '#e2fffc';
  ctx.fillStyle = gel.mid;
  ctx.beginPath();
  ctx.moveTo(-19, 13);
  ctx.bezierCurveTo(-27, -34, 24, -31, 19, 14);
  for (let i = 0; i < 3; i++) {
    const right = 19 - i * 12.67;
    ctx.quadraticCurveTo(right - 6, 3 + Math.sin(t * 19 + i) * 6, right - 12.67, 13);
  }
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = '#09202a';
  for (const sign of [-1, 1]) {
    ctx.beginPath();
    ctx.ellipse(sign * 7, -6, 2.8, drop > 0.7 ? 0.9 : 4.6, 0, 0, TAU);
    ctx.fill();
  }
  ctx.beginPath();
  ctx.arc(0, 3, drop > 0.6 ? 4 : 2, 0, TAU);
  ctx.fill();
  ctx.strokeStyle = '#ffdb69';
  ctx.lineWidth = 3;
  if (b.cause==='saw') {
    // Even the halo came out in two portions.
    const split=Math.min(1,Math.max(0,(t-.36)*5));
    for (const side of [-1,1]) {
      ctx.save();
      ctx.translate(side*12*split,-30+split*split*(27+side*7));
      ctx.rotate(side*split*1.05);
      ctx.beginPath();ctx.ellipse(0,0,23,5,0,-side*Math.PI/2,-side*Math.PI/2+Math.PI);ctx.stroke();
      ctx.restore();
    }
  } else {
    ctx.beginPath();
    ctx.ellipse(0, -30 + drop * drop * 26, 23, 5, drop * 0.3, 0, TAU);
    ctx.stroke();
  }
  ctx.restore();
}
