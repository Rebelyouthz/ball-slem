import { batch, scene, sheet } from '../mall.mjs';

export default batch(5, 'doden', 'Döden, skrotet och efterspelet', 'De dödar som saknas, kroppsdelar, stänk och allt det dumma som händer efteråt. Vex är gelé, så det är grönt, blankt och hjärtlöst.', [
  sheet('D01', 'Tolv nya slut', ['dodar', 'vex'], 4, 3, `
    Twelve ways for Vex to end badly. He is made of jelly, so nothing is bloody, only emerald, wet and embarrassing. Each picture shows the exact moment that is funniest.`, `
    die_drip: a single thick icicle straight down through him; he stands frozen in the middle of a sentence with one finger raised
    die_short: a short circuit: three machine parts leave his body in different directions, blue lightning, his hair of slime standing on end
    die_rocks: a neat heap of rocks; only one mitten hand sticks up and feels for the next stone, which hangs right above it
    die_pressure: squeezed by deep pressure to the size of a marble, two enormous eyes, a tiny round mouth
    die_cart: flat on the front of a mine cart like a figurehead, arms out, eyes to the sides, the lantern in his mouth
    die_boss_drill: wound around a giant drill bit like a scarf, dizzy, still smiling politely
    die_boss_ice: frozen inside a clear ice cube in the arms of a machine that rocks him like a baby
    die_boss_soup: in a soup ladle of brass, with a slice of carrot on his head, being tasted
    die_boss_smith: hammered into a perfect green spoon, his face in the bowl of the spoon
    die_boss_seraph: cut into thin slices and sorted in an index box with paper tabs, every slice with a bit of the face
    die_boss_overseer: rolled up in an endless form like a sausage roll, a red stamp on the forehead
    die_headless: the lower half of him runs on without a head, arms swinging, in a wonderful mood`, { key: 'magenta' }),
  sheet('D02', 'Vex i bitar', ['vex', 'dodar'], 4, 4, `
    Pieces of Vex after an accident. Solid emerald jelly, glossy skin on the outside, lighter and full of bubbles on the cut surface, with a wet highlight. The pieces belong together and have the same size and light as if they came from one body.`, `
    bit-skiva-1: the top slice of him: a dome with two eyebrows
    bit-skiva-2: the second slice: with both eyes, looking down at the next slice
    bit-skiva-3: the third slice: with an open mouth
    bit-skiva-4: the bottom slice: flat and round, like a cushion
    bit-halv-v: the left half with one eye, half a mouth, looking to the right
    bit-halv-h: the right half with one eye, half a mouth, looking to the left, offended
    bit-platt: flattened to a round pancake, face in the middle, seen from above
    bit-affisch: flattened against a wall like a poster, arms and mouth wide, seen from the front
    bit-remsa: a long flat strip like a tongue with two eyes at one end, wavy
    bit-spagett: long thin spaghetti of jelly in a bundle, an eye at the end of one of them
    bit-hal: the whole of him with a perfectly round hole through the belly, looking at us through it from above
    bit-skinn: only his empty skin, like a wet sock, with the face still on
    bit-krutong: a small black burnt cube with two white eyes, smoke
    bit-is-1: a frozen block with an eye and half a mouth, frost
    bit-is-2: a frozen piece with only the mouth, still talking
    bit-is-3: a frozen hand with a raised finger`, { key: 'magenta' }),
  sheet('D03', 'Lösa delar', ['vex'], 5, 4, `
    Loose body parts of Vex, each one with its own will. Emerald jelly, thick black outline.`, `
    vex-ogat-rakt: an eye with a green iris, looking straight at us
    vex-ogat-sida: the same eye from the side with its wet green string
    vex-ogat-rott: the same eye, bloodshot red, a burst vein
    vex-ogat-blinkar: the same eye on the floor, half closed, winking
    vex-ogat-spricka: the same eye with a crack like a marble
    vex-ogat-hanger: the same eye hanging downward from a long string
    vex-hand-oppen: a mitten hand, palm toward us
    vex-hand-knyten: the same hand as a fist
    vex-hand-tumme: the same hand, thumb up
    vex-hand-pekar: the same hand, pointing to the right
    vex-hand-kryper: the same hand crawling on its fingers like a spider
    vex-hand-vinkar: the same hand waving
    vex-tander-stangda: a set of teeth, closed, on two small feet
    vex-tander-oppna: the same teeth, open in mid chatter, on two small feet
    vex-tunga: a tongue, stretched, still tasting
    vex-ogonbryn: two eyebrows, angry, without a face
    vex-klump-1: a round lump of jelly with a bubble
    vex-klump-2: a lump of jelly with a stretched thread
    vex-klump-3: a small drop with a surprised expression
    vex-hjarta: a small golden machine heart, beating, with wet green jelly on it`, { ratio: '5:4', key: 'magenta' }),
  sheet('D04', 'Stänk och pölar', ['vex', 'dodar'], 4, 4, `
    Splashes of thick glossy emerald slime for walls and floors. High contrast, thick rims with highlights, trapped bubbles, lighter where it is thin. No faces.`, `
    stank-rund-1: a round splash on a wall, seen from the front, eight arms of different length
    stank-rund-2: another round splash, denser, with small satellites
    stank-stor: a gigantic splash with a hole in the middle where somebody stood
    stank-strale: a splash in one direction, a fan to the right
    stank-streck: a long thin line of drops, as from a saw blade
    stank-skval: a wide wave that has just hit a wall
    rinn-1: slime that runs down from an edge in five streaks of different length
    rinn-2: slime that runs down in one thick streak with a heavy drop at the end
    rinn-tradar: thin threads that stretch between two edges
    pol-liten: a small puddle seen from the side, a flat shiny lens
    pol-stor: a wide puddle seen from the side, with bubbles
    pol-krona: the crown of drops at the moment something lands in a puddle
    tak-droppar: drops that hang from a ceiling, one on its way
    fot-spar: a trail of round wet prints
    hand-avtryck: the print of a hand that has slid down a wall
    kropp-avtryck: the print of a whole surprised body on a wall`, { key: 'magenta' }),
  sheet('D05', 'Efterspelet', ['saker', 'fiender', 'folk'], 4, 4, `
    Small, stupid and completely unnecessary things that happen right after somebody has died.`, `
    efter-mopp: a mop that comes in from the side, held by a thin arm in a black sleeve
    efter-hink: a bucket with a mop print and one eye floating in it
    efter-blankett: a form that falls slowly like a leaf, empty lines and a red round stamp without letters
    efter-krona: a wreath with a ribbon without text, a little too small
    efter-hatt: a miner's helmet that lands on an eye
    efter-lampa: a lamp shot to pieces, still swinging
    efter-larv: the green larva from the reference (row 1, column 1) carrying a piece of emerald jelly in its mouth, very happy
    efter-applad: three of the green larvae sitting in a row, clapping politely with their tiny front feet
    efter-siffror: three of the green larvae holding up empty score cards
    efter-krita: the outline of a slime creature in white chalk, with far too many arms
    efter-kon: an orange cone and a strip of yellow and black tape
    efter-ljus: a tea light and a flower in a jam jar
    efter-gravsten: a tiny crooked gravestone without text with an eye that peeps out from behind it
    efter-sked: a big spoon that scoops up a little jelly
    efter-flaska: jelly in a jar with a lid and a neat label without text
    efter-ande: a small transparent green ghost with a halo, bored, on its way up`, { key: 'magenta' }),
  sheet('D06', 'Vad fienderna är gjorda av', ['fiender', 'saker'], 4, 5, `
    Debris from defeated enemies in five materials, one material in each row. Clean, separate, chunky pieces that can fly through the air and bounce.`, `
    rest-robot-1: a dented robot shell with a lamp that is just going out
    rest-robot-2: a spring, stretched, with a screw on it
    rest-robot-3: a cogwheel with a bite taken out of it
    rest-robot-4: a splash of black oil with a rainbow shimmer
    rest-kryp-1: six insect legs running on by themselves in a line
    rest-kryp-2: a shell from a beetle, upside down, rocking
    rest-kryp-3: two feelers that still look around
    rest-kryp-4: a splash of yellow and orange goo
    rest-kristall-1: a big triangular shard of teal crystal
    rest-kristall-2: three small shards that ring
    rest-kristall-3: a crystal core, cracked, light leaking out
    rest-kristall-4: a cloud of glittering crystal dust
    rest-vaxt-1: a torn leaf with teeth marks
    rest-vaxt-2: seeds that shoot out of a capsule
    rest-vaxt-3: a root that curls up
    rest-vaxt-4: a cloud of glowing spores
    rest-gele-1: a lump of orange jelly with one eye
    rest-gele-2: a torn piece of orange jelly membrane
    rest-gele-3: a splash of orange jelly
    rest-gele-4: a drop of orange jelly with a swallowed bone`, { ratio: '4:5', key: 'magenta' }),
  sheet('D07', 'Tjugofyra pannkakor', ['fiender'], 6, 4, `
    All twenty-four small enemies of the reference in the same order, each one completely flattened by something heavy that fell from above: a flat, wide shape seen from the side and slightly from above, eyes popped out to the sides like corks, details still recognisable, small cracks or drops around it.`,
    ['the fat green larva', 'the round furry dark blue bat', 'the teal beetle with two red horns', 'the black spider with its violet belly', 'the violet leech', 'the round orange and grey drone with a red eye',
      'the blue jellyfish', 'the tired green spore ball', 'the mushroom with a pink cap', 'the spider of bone with a burning eye', 'the armoured robot, its teal shield bent like a tray', 'the round blue frost cannon with snow on its head',
      'the violet crystal with an eye', 'the stone with teal crystals and a big mouth', 'the rubber stamp on two spring legs', 'the brown bat with scissors for feet', 'the floor planks with splinter teeth', 'the blue glass frog, three brass cartridges still inside',
      'the dark clerk with a green visor and his sack of gold', 'the rusty worm of iron rings with a drill for a nose', 'the grey mud copy of Vex with button eyes', 'the black shape of smoke with its finger to its mouth', 'the yellow and black claw drone', 'the shopkeeper in the purple hood, price tags all around']
      .map((who, i) => [`platt-${String(i + 1).padStart(2, '0')}`, `${who}, flat as a pancake`]),
    { ratio: '3:2', key: 'gron', more: 'The rows and columns are the same as in the reference.' }),
  scene('D08', 'Dödsalbumet', ['stil', 'saker'], `
    An old photo album lies open on a dark wooden table, seen straight from above and filling the picture. Both pages are thick black paper with empty places for pictures: on each page three rows of two empty photo corners in worn gold. Small drops of dried green slime, a pressed flower, a coffee ring, a paper clip. Beside the album lie a pen on a small velvet cushion, a tea light in a jam jar and one loose eye that reads along. Soft warm lamp light from the upper left, deep shadows at the edges.`, { check: ['sidorna är tomma, ingen text'] }),
]);
