import { readFileSync } from 'node:fs';
import { expect, it } from 'vitest';

it('never hides a button of the stunt school because the move has not been learnt yet', () => {
  const rules = readFileSync('src/styles/school.css', 'utf8').match(/\[data-lacks[^,{]*\.touch-btn[^,{]*/g)!;
  expect(rules).toHaveLength(4);
  for (const rule of rules) expect(rule).toContain('#touch-controls');
});
