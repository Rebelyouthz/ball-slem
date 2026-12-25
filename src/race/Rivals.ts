import type { Board, Score, Sprint } from './Online';

export type Rival = Pick<Score,'alias' | 'metres'>;

/** Snapshot only published scores. People tied at one depth share a marker. */
export function rivalLine(board: Board): Rival[] {
  const best = board.me?.metres ?? 0;
  const depths = new Map<number,Rival>();
  for (const entry of [board.rival,...(board.near??[]),...board.top]) {
    if (entry && entry.metres>best && !depths.has(entry.metres)) depths.set(entry.metres,entry);
  }
  return [...depths.values()].sort((a,b)=>a.metres-b.metres);
}

/** Presentation only. Neither commands nor race state are touched by a pass. */
export function overtake(s: Sprint, depth: number): Rival | undefined {
  if (!s.target || depth<=s.target.metres) return;
  let last: Rival;
  do {
    last=s.target;
    s.target=s.upcoming?.shift();
    s.passed=(s.passed??0)+1;
  } while (s.target && depth>s.target.metres);
  return last;
}

export const inSight = (left: number) => left>=0 && left<=25;
