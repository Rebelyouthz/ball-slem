/** The painted faces, in the order they stand on their sheets: four by four for people, eight by four for Vex. */
export const FACES = 'calm talk wide think warm laugh smug sly sad hurt scared cry angry shout astonished weary'.split(' ');
export const VEX_FACES = (
  'calm talk wide blink wave happy laugh stars smug sly wink evil heartbroken sad bawl exhausted ' +
  'nervous scared scream stalks grumpy angry roar suspicious think crosseyed disgust love yawn asleep silly hero'
).split(' ');

/** Column and row of a Vex face on his sheet, which is two squares side by side. */
export function vexCell(mood: string): [number, number] {
  const i = Math.max(0, VEX_FACES.indexOf(mood));
  return [(i % 4) + (i > 15 ? 4 : 0), Math.floor((i % 16) / 4)];
}
