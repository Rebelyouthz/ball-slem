import { KEYS, REFS, THINGS, batch, loop, refLines } from '../mall.mjs';

/** One creature alone on a flat colour: a big clean picture, and the first and last frame of its clip. */
function still(id, name, ref, key, what) {
  const k = KEYS[key];
  const prompt = [
    refLines([ref]),
    `${what} One single picture of it, whole, in the middle of a wide frame. It takes up about sixty percent of the height, so that there is room to move on all sides. Seen from the side and slightly from the front, facing right, in a relaxed starting pose with a strong silhouette. Redraw it in high resolution with richer materials, but keep the design, the proportions, the colours and the personality exactly.`,
    THINGS,
    `The whole background is one flat, even, unlit ${k.word} (${k.hex}) from edge to edge. No floor, no shadow, no gradient, no glow on the background, and no ${k.word} light on the creature.`,
    'No lettering, no logo, no watermark, no signature, no frame around the picture.',
  ].join('\n\n');
  return { id, name, kind: 'bild', ratio: '16:9', size: '2K', refs: [ref], cut: true, flat: true, key: k.hex, prompt, promptKey: prompt, check: [`helt jämn bakgrund (${k.hex})`, 'hela figuren syns, med luft runt om'] };
}

const jobs = [];
const move = (id, name, ref, key, what, idle, attack, hit, o = {}) => {
  jobs.push(still(`E${id}`, name, ref, key, what));
  jobs.push(loop(`G${id}`, `${name}, rörelse`, 8, `ut:E${id}`, `
    [0-3s] ${idle} [3-5.5s] ${attack} [5.5-7s] ${hit} [7-8s] It shakes it off and returns calmly to exactly the pose of the first frame.`, { key, model: 'veo', check: ['första och sista bilden är lika', 'bakgrunden är lika hela tiden'], ...o }));
};
const at = (r, c) => `The creature in row ${r}, column ${c} of the reference`;

// The eight new ones first: they do not move at all today
move('01', 'Stämpeln', 'fiender', 'gron', `${at(3, 3)}: a living rubber stamp on two spring legs, dripping with red ink.`,
  'It bobs on its springs, impatient, ink drips, it looks at the time on a wrist it does not have.', 'It crouches until the springs are flat, jumps high and stamps down hard, flat to the ground, ink splashes to the sides.', 'It is hit, tips backward, the springs wobble, it looks deeply offended.');
move('02', 'Klipparen', 'fiender', 'gron', `${at(3, 4)}: a scrawny brown bat with a pair of scissors for feet.`,
  'It flaps in place with uneven beats and practises small snips in the air.', 'It pulls back, dives forward and snips three times, fast and with great pleasure.', 'It is hit and tumbles half a turn, one wing over its head, scissors open.');
move('03', 'Golvet', 'fiender', 'gron', `${at(3, 5)}: a piece of floor made of planks with a wide mouth full of splinter teeth and two loose eyes.`,
  'It pretends to be an ordinary floor: the mouth is closed and the eyes look innocently at the ceiling, one of them peeks.', 'The planks fly up, the mouth opens as wide as it can and snaps shut twice.', 'It is hit, coughs out a boot and two splinters.');
move('04', 'Glasgrodan', 'fiender', 'magenta', `${at(3, 6)}: a transparent blue frog that has swallowed three brass cartridges.`,
  'It breathes slowly, its throat swells, the cartridges float around in its belly.', 'It gulps, blows up like a balloon and spits out one cartridge to the right with great force.', 'It is hit, its whole body ripples like water, the eyes go in different directions.');
move('05', 'Bokhållaren', 'fiender', 'magenta', `${at(4, 1)}: a thin dark clerk with a green visor and a sack of gold on its back, running.`,
  'It runs on the spot in a panic, coins jump out of the sack, it looks over its shoulder.', 'It stops, counts a coin with lightning fingers, bites it and stuffs it into its shirt.', 'It is hit, throws itself flat over the sack and hugs it.');
move('06', 'Masken', 'fiender', 'gron', `${at(4, 2)}: a rusty worm of iron rings with a drill for a nose.`,
  'It breathes ring by ring from tail to head, gravel falls off it.', 'The drill starts to spin, it stretches forward and bores through the air, sparks.', 'It is hit, the rings are pressed together like an accordion and spring out again.');
move('07', 'Vikarien', 'fiender', 'gron', `${at(4, 3)}: a failed copy of Vex made of grey mud, with buttons for eyes, a loose tongue and a real pistol.`,
  'It tries to smile like Vex and does not manage, a button slides down its face, it pushes it back.', 'It lifts the pistol the wrong way round, notices, turns it and fires to the right.', 'It is hit, a hole goes straight through it, it looks through the hole and is impressed.');
move('08', 'Tystnaden', 'fiender', 'magenta', `${at(4, 4)}: a black shape of smoke with an enormous empty mouth and one finger raised to hush.`,
  'It sways like smoke in a draught, the finger in front of its mouth.', 'It leans forward and its mouth grows to twice the size, everything bends in toward it without a sound.', 'It is hit and torn open like smoke, then it gathers again.');
// The old ones get a body of their own
move('09', 'Larven', 'fiender', 'magenta', `${at(1, 1)}: a fat green segmented larva with a dark head and one yellow eye.`,
  'It crawls on the spot in soft waves and chews on nothing.', 'It rears up, shows small teeth and throws itself forward.', 'It is hit, curls up into a ball, peeps out.');
move('10', 'Fladdermusen', 'fiender', 'gron', `${at(1, 2)}: a round fluffy dark blue bat with pink eyes and two violet wings spread out to the sides.`,
  'It flaps in place, friendly in a way that is not reassuring.', 'It folds its wings, screams so that its whole body trembles, and shoots forward.', 'It is hit, loses a tuft of fur and spins one turn.');
move('11', 'Skalbaggen', 'fiender', 'magenta', `${at(1, 3)}: a teal armoured beetle with two red crystal horns.`,
  'It scrapes with one foot like a bull and puffs.', 'It lowers its head and charges with sparks around its horns.', 'It is hit, bounces up on its back, kicks with all six legs and rolls over again.');
move('12', 'Spindeln', 'fiender', 'gron', `${at(1, 4)}: a mechanical spider with a round violet belly of glass and four red eyes.`,
  'It stands swaying on its legs and polishes one eye.', 'It lifts its two front legs, the belly lights up, and it spits a glowing thread to the right.', 'It is hit, all legs slide out to the sides, it pulls them in one by one.');
move('13', 'Igeln', 'fiender', 'gron', `${at(1, 5)}: a violet segmented leech with a round mouth full of teeth.`,
  'It feels its way in the air with its round mouth.', 'It draws itself together until it is short and thick, and shoots out to three times its length.', 'It is hit, gets a knot in the middle, and unties it.');
move('14', 'Drönaren', 'fiender', 'gron', `${at(1, 6)}: a round drone of orange and grey steel with one red eye.`,
  'It hovers, the outer ring turns slowly, the eye searches.', 'The eye narrows to a dot, the ring spins fast, a red beam charges and is fired to the right.', 'It is hit, wobbles, a screw flies off, the eye blinks out of time.');
move('15', 'Maneten', 'fiender', 'gron', `${at(2, 1)}: an angry blue glowing jellyfish.`,
  'It pumps upward and sinks, its tentacles trail behind.', 'All its tentacles stretch out like lightning, small sparks between them.', 'It is hit, is pressed flat like a hat and pops up again.');
move('16', 'Sporen', 'fiender', 'magenta', `${at(2, 2)}: a yellow green ball of spores that looks terribly tired.`,
  'It sighs, deflates a little, and fills up again.', 'It swells, trembles, holds its breath and sneezes out a cloud of green spores.', 'It is hit, small puffs come out of all its pores, a tear.');
move('17', 'Flugsvampen', 'fiender', 'bla', `${at(2, 3)}: a grumpy mushroom with a pink cap and teal dots.`,
  'It mutters to itself and taps with one foot.', 'It pulls its cap down over its eyes and butts forward.', 'It is hit, the cap spins a whole turn around its head.');
move('18', 'Bentaggen', 'fiender', 'magenta', `${at(2, 4)}: a spider of bone with a burning eye in the middle.`,
  'It clicks with its legs, the eye flames up and dies down.', 'It draws its legs together into a fist and stabs forward with all of them.', 'It is hit, falls apart into loose bones, and the bones find their way back.');
move('19', 'Vakten', 'fiender', 'magenta', `${at(2, 5)}: a heavy armoured robot with a shield of teal light.`,
  'It stands heavy, breathes steam and moves its shield a little.', 'It takes one step and pushes the shield forward with its whole weight.', 'It is hit, the shield flickers and goes out, it shakes it like an old torch until it comes on.');
move('20', 'Kanonen', 'fiender', 'magenta', `${at(2, 6)}: a round blue frost cannon on two feet with snow on its head.`,
  'It shivers, a little snow falls off its head.', 'It inhales, the barrel gets frosty, and it fires a ball of snow to the right and slides backward.', 'It is hit, the barrel bends down like a trunk and rises again.');
move('21', 'Prismat', 'fiender', 'gron', `${at(3, 1)}: a violet crystal with a teal eye and dark claws of metal.`,
  'It turns slowly around its own axis, light wanders through its facets.', 'It stops dead, the eye opens wide and a beam splits into three.', 'It is hit, gets a crack that glows, and the crack heals.');
move('22', 'Kristallgapet', 'fiender', 'magenta', `${at(3, 2)}: a stone with teal crystals and an enormous mouth.`,
  'It pretends to be a stone, the mouth closed, one eye open.', 'It rises, roars so that the crystals ring and bites twice.', 'It is hit, two crystals fall off, it looks for them.');
move('23', 'Gripen', 'maskiner', 'gron', 'Gripper, the small yellow and black claw drone, with a crooked smiling mouth that a child once drew on him with white chalk.',
  'He hovers with small blue flames from his jets and looks around as if he had something to hide.', 'He shoots both claws forward, grabs something that is not there and hugs it.', 'He is hit, sparks, one claw drops, he screws it on again.');
move('24', 'Göran', 'fiender', 'magenta', 'Goran: a very small and very happy version of the green larva in row 1, column 1, in a yellow hard hat that is far too large, with a paper lunch bag on a string.',
  'He waves with six small feet, the helmet slides down over his eyes, he pushes it up.', 'He sees something wonderful, jumps on the spot and claps.', 'A pebble bounces off his helmet, he thinks it is the best thing that has ever happened to him.');
// Bosses
move('31', 'Borrväktaren', 'maskiner', 'magenta', 'The Drill Warden.',
  'It idles, the exhaust coughs, it drums with one chain track, bored.', 'The drill spins up, it rears on its tracks like a horse and drives the drill forward.', 'It is hit, the dome cracks, oil, the lamp blinks, it looks surprised, almost happy.');
move('32', 'Kryomatriarken', 'maskiner', 'magenta', 'The Cryo Matriarch.',
  'She rocks her empty arms slowly, frost falls from her dress.', 'She lifts both hands and throws a fan of ice spears to the right.', 'She is hit, a crack runs over her shoulder, she covers her empty arms.');
move('33', 'Alkemistkolossen', 'maskiner', 'magenta', 'The Alchemist Colossus.',
  'It stirs its own belly, the soup bubbles, it tastes, thinks, adds salt.', 'It opens its mouth and throws up a wave of green soup to the right.', 'It is hit in the belly, the soup sloshes over the edge of the glass, it burps.');
move('34', 'Vulkansmeden', 'maskiner', 'gron', 'The Volcano Smith with a sledge hammer as large as a man.',
  'He breathes heavily, lava pulses in the cracks, sweat of sparks.', 'He swings the hammer over his head and slams it down, the ground glows.', 'He is hit, sinks to one knee, leans on the hammer and gets up.');
move('35', 'Prismaserafen', 'maskiner', 'gron', 'The Prism Seraph with two large wings of violet and teal crystal spread out.',
  'It floats with folded arms, the wings breathe, it looks through papers of light.', 'It opens its arms, five coloured beams shoot out like a fan.', 'It is hit, papers of light fly out of order, it hurries to sort them.');
move('36', 'Overseer-9', 'maskiner', 'gron', 'Overseer-9 with two long thin claw arms.',
  'The sphere hangs still, the iris focuses, the claw arms adjust something invisible.', 'The eye opens wide, the arms hammer down in turn, left, right, left.', 'It is hit, the picture in the eye flickers, for a moment the pupil is round and frightened like a child\'s.');
// People and helpers
move('41', 'Ettan', 'ettan', 'magenta', 'One, whole figure, proud.',
  'He stands with his hand on his hip and scratches a stitch.', 'He blows his whistle with full cheeks and points with his whole arm to the right like a gym teacher.', 'His arm falls off at the shoulder, he catches it with the other hand and sticks it back as if nothing had happened.');
move('42', 'Nova', 'nova', 'gron', 'Nova.',
  'She sways, her heart glows and fades, she looks at everything as if it were the first time.', 'She jumps, forgets that she has already jumped, and jumps once more in the air.', 'She lands on her nose, looks up and laughs.');
move('43', 'Elva', 'nova', 'gron', 'Elva, awake and standing, whole figure: rust red knitted sweater, short brown trousers, thick socks, small rubber boots, her lantern in one hand.',
  'She stands swinging her lantern and looks around with big eyes.', 'She takes a few steps on the spot, stops, kneels, puts her ear to the ground and knocks: three knocks, a pause, two knocks.', 'She hears something, jumps up and smiles with her whole face.');
const smallSet = 'These are builders made of the hero\'s own slime, no bigger than a mitten, in dented yellow hard hats that are far too large.';
move('44', 'Klick, Kladd och Klet', 'vex', 'magenta', `Blob, Smudge and Goo, side by side: Blob round and strong, Smudge flat and sleepy, Goo thin and polite. ${smallSet}`,
  'Blob hammers on an invisible nail, Smudge nods off and wakes up, Goo holds up a single screw and waits politely.', 'Blob gives a signal, all three lift something heavy and invisible above their heads, Goo ends up under it and is pressed flat.', 'Goo pops up again with his helmet back to front, and the other two applaud.');
const work = (id, name, who, what, greet) => move(id, name, 'folk', 'gron', who, what, greet, 'The figure is interrupted by a thought, shakes its head and starts again.', { check: ['ansiktet är likadant hela tiden', 'första och sista bilden är lika'] });
work('51', 'Kaelen i arbete', 'Kaelen, whole figure, standing, a glass flask with green light in one hand.', 'He tilts the flask against the light, shakes it, lifts his goggles and writes on an invisible note.', 'He looks up, sees us, tries to look strict and nods warmly.');
work('52', 'Skarv i arbete', 'Skarv, whole figure, standing, a bone saw in one gloved hand and a cloth in the other.', 'He polishes the saw with small loving strokes and holds it up to the light.', 'He looks up, discovers a drop of something red on his glove, sways, and gets his balance back.');
work('53', 'Rost i arbete', 'Rost, whole figure, in front of a small anvil with a glowing piece of iron, a heavy hammer in her right hand.', 'She hammers in a slow steady beat, three strokes, a pause, two strokes, sparks fly.', 'She pushes up her visor, wipes her forehead with her arm and grins with her whole face.');
work('54', 'Sprak i arbete', 'Sprak, whole figure, headphones on, a microphone in one hand and a cable around one foot.', 'She nods to a beat only she can hear, turns an invisible knob and dances with her shoulders.', 'She hears something, freezes, presses one earphone to her ear and points at us.');
work('55', 'Lut i arbete', 'Lut, whole figure, wrench over his shoulder, a tin mug of coffee in the other hand.', 'He drinks coffee with great concentration, his beard moves, he rocks on his heels.', 'He points at something with the wrench, shakes his head at the state of it and lifts his mug to us.');

// Effects: no first picture is needed
const fx = (id, name, what, o = {}) => jobs.push(loop(`X${id}`, name, o.sec ?? 4, null, what, { on: 'svart', once: true, model: 'veo', check: ['inget åker ut ur bild', o.key ? 'jämn bakgrund' : 'helt svart bakgrund'], ...o }));
fx('01', 'Effekt: explosion', 'One single cartoon explosion in the exact middle: a white flash, a thick ball of orange and yellow fire, a ring that expands, dark smoke that curls and disappears completely. The last second is empty black.');
fx('02', 'Effekt: slemsmäll', 'One single splash of thick glossy emerald slime in the exact middle: it bursts in all directions like a crown, long threads stretch and snap, drops fall down out of the crown and vanish below. The last second shows only the empty background.', { key: 'magenta', on: '' });
fx('03', 'Effekt: lavaplask', 'One single splash of glowing lava from the bottom centre: it shoots up like a fountain, thick orange drops with a dark crust fall back, embers rise and go out. The last second is empty black.');
fx('04', 'Effekt: isen krossas', 'A block of clear teal ice in the exact middle gets a crack, holds its breath and bursts into large glittering shards that spin toward the edges and fade, with a cloud of frost. The last second is empty black.');
fx('05', 'Effekt: blixtar', 'Teal and white lightning crawls between two invisible points to the left and to the right, branches, jumps, gathers in the middle into one hard flash and is gone. The last second is empty black.');
fx('06', 'Effekt: sågens gnistor', 'A steady fan of orange sparks as from a saw blade, thrown from the lower left corner to the upper right, with bouncing glowing splinters. It goes on evenly the whole time.', { sec: 6 });
fx('07', 'Effekt: damm vid landning', 'A ring of light grey dust that is pushed out along the ground from the middle to both sides, curls up at the ends and dissolves completely. The last second is empty black.');
fx('08', 'Effekt: ljuspelare', 'A soft column of pure white light rises from the bottom centre to the top, widens, small glittering grains float up in it, it pulses three times, then twice, and fades out completely. Only white light, no colour.', { sec: 6 });
fx('09', 'Effekt: eld', 'A living fire at the bottom centre, painted flames in yellow, orange and red with clear shapes, a few embers. It burns evenly the whole time.', { sec: 6 });
fx('10', 'Effekt: ånga', 'A thick column of white steam pours up from the bottom centre, curls and thins out before it reaches the top edge. It goes on evenly the whole time.', { sec: 6 });

export default batch(9, 'varelser', 'Varelserna rör sig', 'Först en stor, ren bild av varje varelse, sedan ett klipp på åtta sekunder där den lever, attackerar och får stryk. Jag klipper ut rutorna och gör sprite sheets. De åtta nya fienderna ligger först, för de rör sig inte alls i dag.', jobs);
