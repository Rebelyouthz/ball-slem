import { CEIL_SPIKE_H } from '../../core/Constants';
import type { SlimeRenderState } from '../../physics/SoftBodySlime';
import { thrown, type TrickDef } from '../../game/Tricks';
import type { Mood } from './Face';

/** How close the saws are before Vex looks up in fear. */
export const FEAR_LINE = CEIL_SPIKE_H + 115;

/** Swinging faster than this pulls the cheeks back, px/s. */
const RUSH = 640;

const BY_TIER: readonly (readonly Mood[])[] = [
  ['joy', 'cheeky', 'whee', 'happy'],
  ['cheeky', 'cocky', 'whee', 'proud'],
  ['cocky', 'rush', 'fierce', 'proud'],
  ['stars', 'rush', 'triumph'],
];

/** Every move has a face of its own, and always the same one. */
export function faceOf(t: TrickDef): Mood {
  if (t.gun === 'whirl') return 'evil';
  if (t.gun === 'counter') return 'cocky';
  if (thrown(t.gun)) return 'wow';
  let n = 0;
  for (let i = 0; i < t.id.length; i++) n = (n * 31 + t.id.charCodeAt(i)) >>> 0;
  const faces = BY_TIER[t.tier];
  return faces[n % faces.length];
}

/** The one feeling that shows. What matters most right now wins. */
export function pickMood(s: SlimeRenderState, idle: Mood | null): Mood {
  if (s.hurtAnim > 0) return 'hurt';
  if (s.missingBlade) return 'scared';
  if (s.mood) return s.mood;
  if (s.meteorSlamActive) return 'grit';
  if (s.y < FEAR_LINE && !s.grappleActive) return s.hp < 0.35 ? 'panic' : 'scared';
  if (s.trick) return thrown(s.trick.gun) && s.trickT > 0.74 ? 'cheeky' : faceOf(s.trick);
  if (s.dashTimer > 0) return 'grit';
  if (s.grappleActive) return Math.hypot(s.vx, s.vy) > RUSH ? 'rush' : 'whee';
  if (s.sick) return 'sick';
  if (s.wet) return 'puffed';
  if (s.firing) return s.feverActive ? 'fierce' : 'aim';
  if (s.feverActive) return 'fierce';
  if (s.wallSlap) {
    const age = s.slapAge ?? 0;
    if (age < .105) return 'wince';
    if (age < .275) return Math.abs(s.wallSlap) > .74 ? 'crosseyed' : 'puffed';
    return s.wallStick ? 'strain' : 'phew';
  }
  if (s.wallStick !== 0) return 'focus';
  if (!s.onGround && s.vy > 560) return s.hp < 0.28 ? 'panic' : 'falling';
  if (s.hp < 0.12) return idle ?? 'sob';
  if (s.hp < 0.28) return idle ?? (s.combo >= 2 ? 'brave' : 'weary');
  if (s.cold && Math.abs(s.vx) < 90) return 'shiver';
  if (s.flow >= 0.56) return 'cool';
  if (s.combo >= 3) return 'cocky';
  return idle ?? 'calm';
}
