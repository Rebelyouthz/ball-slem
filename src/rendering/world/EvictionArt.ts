import { CASE_CLOSE } from '../../world/Foes';
import type { Ctx } from './Parts';

const brass = '#ffc758', dark = '#190f25', white = '#fff4cf';
const sides = [-1, 1] as const;

function panel(c: Ctx, x: number, y: number, w: number, h: number, r: number, color: string, border = 0) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = color;
  c.fill();
  if (border) {
    c.strokeStyle = dark;
    c.lineWidth = border;
    c.stroke();
  }
}

/** A tenant waves goodbye with two frantic boots. The feet lag the knees. */
function boot(c: Ctx, side: number, phase: number) {
  c.save();
  c.translate(side * 13, 15);
  c.scale(side, 1);
  c.rotate(-.43 + .64 * Math.sin(phase));
  panel(c, -3, 0, 6, 17, 3, white, 2);
  panel(c, -3, 7, 6, 3, 0, '#f35447');
  c.translate(0, 16);
  c.rotate(-.16 + .26 * Math.sin(phase - 1));
  panel(c, -5, -3, 17, 10, 4, '#46304e', 2.7);
  panel(c, -5, 4, 17, 3, 1, brass);
  panel(c, 4, -2, 5, 2, 1, white);
  c.restore();
}

/** The spring overshoots, recoils, then wobbles with the suitcase. */
function popEye(c: Ctx, side: number, sent: number) {
  const age = Math.max(0, sent - (side > 0 ? .08 : 0));
  if (!age) return;
  const reach = 1 - Math.exp(-5 * age) * Math.cos(13 * age);
  c.save();
  c.translate(side * 17, -10);
  c.rotate(side * (.63 + .26 * Math.sin(10 * age)));
  c.beginPath();
  c.moveTo(0, 0);
  for (let i = 1; i < 9; i++) c.lineTo(i % 2 ? 3 : -3, -i * 2.3 * reach);
  c.lineTo(0, -21 * reach);
  c.lineWidth = 4;
  c.strokeStyle = dark;
  c.stroke();
  c.lineWidth = 1.8;
  c.strokeStyle = brass;
  c.stroke();
  c.translate(0, -21 * reach);
  const k = Math.min(1, age * 10);
  c.scale(k, k);
  panel(c, -8, -9, 16, 18, 8, white, 2.5);
  panel(c, -4 - side * 2, -2, 8, 10, 4, dark);
  panel(c, -3 - side * 2, -1, 3, 3, 1.5, 'white');
  c.restore();
}

/** Noise Complaint's last word. Closing the case compresses it, then the latch lets go. */
export function eviction(c: Ctx, t: number, dir: number, paint: () => void) {
  const packed = Math.min(1, t / CASE_CLOSE);
  const sent = Math.max(0, (t - CASE_CLOSE) / (1 - CASE_CLOSE));
  const squeeze = .28 * Math.sin(sent * 17) * Math.exp(-sent * 6);
  const open = 1 - Math.max(0, 1 - packed * 2.5) ** 2;
  const lift = (1 - packed) ** 2 * 37;
  c.lineJoin = 'round';
  // The body supplies gravity and the initial hop. This impulse only moves the art.
  c.translate(dir * (packed * 9 + sent * 50), -sent * 74);
  c.rotate(dir * (.14 * Math.sin(packed * Math.PI) + .64 * sent));
  c.scale(1 + squeeze, 1 / (1 + squeeze));

  c.save();
  c.translate(0, lift);
  c.scale(open, open);
  for (const side of sides) {
    if (sent > 0) popEye(c, side, sent);
    if (packed > .5) {
      c.save();
      c.translate(0, -22 * (1 - packed) ** 2 * 4);
      boot(c, side, sent * 15 + side * 1.55);
      c.restore();
    }
  }
  // Open lining, handle and rear shell.
  panel(c, -10, -23, 20, 15, 5, brass, 3);
  panel(c, -6, -19, 12, 9, 2, dark);
  panel(c, -29, -15, 58, 33, 6, '#571a33', 3);
  panel(c, -26, -13, 52, 23, 4, dark);
  c.restore();

  if (packed < 1) {
    c.save();
    c.translate(-dir * 9 * packed * (1 - packed), -12 * Math.sin(Math.PI * packed));
    c.rotate(Math.PI + dir * .24 * packed);
    c.scale(1 - .5 * packed ** 2, 1 - .95 * packed ** 2);
    paint();
    c.restore();
  }

  // The padded front snaps over the body. The two clasps briefly glint on impact.
  const height = 14 + 19 * packed ** 3;
  c.translate(0, lift);
  c.scale(open, open);
  c.translate(0, 18 - height);
  c.scale(1, height / 33);
  panel(c, -29, 0, 58, 33, 5, '#ab2735', 3);
  panel(c, -27, 1, 54, 18, 4, '#e34b32');
  panel(c, -26, 2, 52, 3, 1.5, '#ff9971');
  panel(c, -28, 14, 56, 3, 0, '#63142b');
  for (const side of sides) {
    const x = side * 18;
    panel(c, x - 4, 0, 8, 33, 2, '#643140', 1.8);
    panel(c, x - 1.5, 25, 3, 3, 1.5, brass);
    panel(c, x - 5, 9, 10, 12, 2, sent > 0 && sent < .14 ? white : brass, 1.8);
    panel(c, x - 2, 13, 4, 4, 1, dark);
  }
  // One-way luggage tag.
  c.rotate(-.1);
  panel(c, -9, 10, 15, 13, 6, white, 1.6);
  panel(c, -6, 19, 9, 6, 2, white);
  for (const x of [-7, 0]) panel(c, x, 14, 4, 5, 2, dark);
}
