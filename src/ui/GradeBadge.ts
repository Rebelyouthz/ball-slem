import { grades } from '../rpg/Grade';

type Ctx = CanvasRenderingContext2D;
const { sin, cos, PI, max } = Math;

/** Every colour has a shape of its own, so it can be told without seeing the colour. */
function outline(ctx: Ctx, grade: number, r: number, wobble: number): void {
  ctx.beginPath();
  if (grade < 2) ctx.arc(0, 0, r * 0.88, 0, PI * 2);
  else if (grade === 2) ctx.roundRect(-r * 0.8, -r * 0.8, r * 1.6, r * 1.6, r * 0.22);
  else if (grade === 3) for (let i = 0; i < 6; i++) ctx.lineTo(sin((i / 6) * PI * 2) * r, -cos((i / 6) * PI * 2) * r);
  else {
    const n = grade === 4 ? 5 : 9, deep = grade === 4 ? 0.56 : 0.7;
    for (let i = 0; i < n * 2; i++) {
      const a = (i / (n * 2)) * PI * 2, far = (i % 2 ? deep : 1.08) * (grade === 5 ? 1 + 0.06 * sin(wobble * 7 + i * 1.7) : 1) * r;
      ctx.lineTo(sin(a) * far, -cos(a) * far);
    }
  }
  ctx.closePath();
}

/** A cut stone in its setting, around the origin. Not lit it is only the hole it will sit in. */
export function badge(ctx: Ctx, grade: number, r: number, lit: boolean, time: number): void {
  const { color } = grades[grade];
  ctx.save();
  ctx.lineJoin = 'round';
  outline(ctx, grade, r, time);
  ctx.lineWidth = r * 0.34;
  ctx.strokeStyle = '#05090b';
  ctx.stroke();
  ctx.lineWidth = r * 0.2;
  const metal = ctx.createLinearGradient(-r, -r, r, r);
  metal.addColorStop(0, lit ? '#fff4d2' : '#56646a');
  metal.addColorStop(0.45, lit ? '#b98f4a' : '#323d42');
  metal.addColorStop(1, lit ? '#4e3413' : '#1a2226');
  ctx.strokeStyle = metal;
  ctx.stroke();
  if (!lit) {
    ctx.fillStyle = '#0a1114';
    ctx.fill();
    ctx.restore();
    return;
  }
  ctx.fillStyle = color;
  ctx.fill();
  ctx.clip();
  // Facets: every side catches the light at its own angle.
  const n = grade < 2 ? 12 : grade === 2 ? 4 : grade === 3 ? 6 : grade === 4 ? 10 : 18;
  const turn = grade === 2 ? PI / 4 : 0;
  for (let i = 0; i < n; i++) {
    const a = turn + (i / n) * PI * 2, b = turn + ((i + 1) / n) * PI * 2, mid = (a + b) / 2;
    const light = cos(mid + 0.7 + sin(time * 1.3) * 0.25);
    ctx.fillStyle = light > 0 ? `rgba(255,255,255,${light * 0.5})` : `rgba(8,4,26,${-light * 0.5})`;
    ctx.beginPath();
    ctx.moveTo(sin(a) * r * 0.5, -cos(a) * r * 0.5);
    ctx.lineTo(sin(a) * r * 1.3, -cos(a) * r * 1.3);
    ctx.lineTo(sin(b) * r * 1.3, -cos(b) * r * 1.3);
    ctx.lineTo(sin(b) * r * 0.5, -cos(b) * r * 0.5);
    ctx.fill();
  }
  const table = ctx.createLinearGradient(-r * 0.4, -r * 0.5, r * 0.4, r * 0.5);
  table.addColorStop(0, 'rgba(255,255,255,.72)');
  table.addColorStop(0.42, 'rgba(255,255,255,.1)');
  table.addColorStop(1, 'rgba(10,4,30,.3)');
  ctx.fillStyle = table;
  ctx.beginPath();
  for (let i = 0; i < n; i++) ctx.lineTo(sin(turn + (i / n) * PI * 2) * r * 0.5, -cos(turn + (i / n) * PI * 2) * r * 0.5);
  ctx.fill();
  // One glint that wanders over it.
  const at = ((time * 0.55) % 2) * 2 - 1;
  if (time && at < 1.4) {
    ctx.fillStyle = `rgba(255,255,255,${0.5 * max(0, 1 - Math.abs(at))})`;
    ctx.transform(1, 0, -0.5, 1, at * r * 1.4, 0);
    ctx.fillRect(-r * 0.14, -r * 1.3, r * 0.28, r * 2.6);
  }
  ctx.restore();
}
