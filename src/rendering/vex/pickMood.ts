import { CEIL_SPIKE_H } from '../../core/Constants';
import type { SlimeRenderState } from '../../physics/SoftBodySlime';
import type { Mood } from './Face';

/** How close the saws are before Vex looks up in fear. */
export const FEAR_LINE = CEIL_SPIKE_H + 115;

/** The one feeling that shows. What matters most right now wins. */
export function pickMood(s: SlimeRenderState, idle: Mood | null): Mood {
  if (s.hurtAnim > 0) return 'hurt';
  if (s.mood) return s.mood;
  if (s.meteorSlamActive) return 'grit';
  if (s.y < FEAR_LINE && !s.grappleActive) return 'scared';
  if (s.trick) return s.trick.tier === 3 ? 'stars' : s.trick.tier === 2 ? 'cocky' : 'joy';
  if (s.dashTimer > 0) return 'grit';
  if (s.grappleActive) return 'whee';
  if (s.sick) return 'sick';
  if (s.firing) return s.feverActive ? 'fierce' : 'aim';
  if (s.feverActive) return 'fierce';
  if (s.wallStick !== 0) return 'focus';
  if (!s.onGround && s.vy > 560) return 'falling';
  if (s.hp < 0.28) return 'weary';
  if (s.flow >= 0.56) return 'cool';
  if (s.combo >= 3) return 'cocky';
  return idle ?? 'calm';
}
