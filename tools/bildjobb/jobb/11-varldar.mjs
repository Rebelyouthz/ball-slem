import { batch, scene, sheet, strip } from '../mall.mjs';

const shaft = (id, name, what) => scene(id, name, ['stil'], `
    Vertical backdrop for a mine shaft in a game in which the player falls from top to bottom. ${what} The picture is a view into the depth between two rock walls: the walls with all their details are at the left and right edge, and the middle half is calm, darker and out of focus, because the game is played in front of it. The top edge and the bottom edge have the same brightness and the same kind of content, so that the picture can continue above and below. No characters, no platforms.`,
  { ratio: '9:16', check: ['mitten är lugn och mörk', 'inga figurer'] });

const zones = (rows, f) => rows.map(([zone, look, list]) => list.map((t, i) => [`${zone}-${f}-${i + 1}`, `${look}: ${t}`])).flat();

export default batch(11, 'varldar', 'Världarna och småspelen', 'Nya bakgrunder till alla tio områdena, plattformar och prylar till varje område, småspelens spelplaner och allt det man snubblar över.', [
  shaft('W01', 'Gruvans mynning, bakgrund', 'The upper mine: heavy timber frames, lanterns, ropes, pulleys, old rails that stick out over the edge, daylight like dust from far above.'),
  shaft('W02', 'Glödskogen, bakgrund', 'A forest of giant glowing mushrooms and hanging moss that has eaten an old mine lift, teal and pink spores floating, wet leaves, fireflies.'),
  shaft('W03', 'Frostvalvet, bakgrund', 'Walls of blue ice with frozen machinery, frozen lanterns and a frozen waterfall inside, breath of cold mist, thin northern light far away.'),
  shaft('W04', 'Syraträsket, bakgrund', 'Rusty pipes, burst tanks and dripping yellow green acid, bubbles, warning lamps, corroded ladders, a bathtub on a chain.'),
  shaft('W05', 'Den sjunkna staden, bakgrund', 'A town that has fallen into the shaft: timber houses hang on the walls at all angles, lit windows, a church tower, washing lines, green water that runs down the streets.'),
  shaft('W06', 'Magmasmedjan, bakgrund', 'Black basalt and streams of lava, giant hammers and chains, stacks of saw blades, sparks that rise, hot air.'),
  shaft('W07', 'Kristallkatedralen, bakgrund', 'A cathedral of violet and teal crystal, thousands of small archive drawers between the crystals, broken rainbow light, dust of paper.'),
  shaft('W08', 'Avgrundens kärna, bakgrund', 'The inside of a machine as large as a mountain: black riveted iron, enormous cogwheels, red lamps in rows, cables like veins, oil that drips.'),
  shaft('W09', 'Rötterna, bakgrund', 'A darkness of giant roots without any lamp, only faint golden veins of light in the wood, seeds that glow, soft earth.'),
  shaft('W10', 'Hjärtat, bakgrund', 'The inside of something living: walls of warm green gel with old cogwheels and amber crystals stuck in it, golden light that pulses, slow drops.'),
  sheet('W11', 'Plattformar, del 1', ['stil', 'saker'], 4, 5, `
    Building pieces for floors in a game seen exactly from the side. Every row is one area of the mine and has four pieces: a left end, a middle piece that can be repeated, a right end, and a short separate ledge. The upper edge is perfectly straight and horizontal at the same height in every piece, and the pieces of a row fit together without a seam.`,
    zones([
      ['mynning', 'old mine: heavy planks with iron bands and gravel', ['left end', 'middle piece', 'right end', 'short ledge on a bracket']],
      ['glod', 'glowwood: wet bark with moss and small glowing mushrooms', ['left end', 'middle piece', 'right end', 'a big flat mushroom']],
      ['frost', 'frost vault: blue ice with snow on top', ['left end', 'middle piece', 'right end', 'a floating ice floe']],
      ['syra', 'acid mire: corroded steel grating with drops of acid', ['left end', 'middle piece', 'right end', 'a rusty pipe lid']],
      ['stad', 'sunken town: roof tiles and timber', ['left end', 'middle piece', 'right end', 'a tilted balcony']],
    ], 'golv'), { ratio: '4:3', key: 'magenta', check: ['överkanten är rak och på samma höjd'] }),
  sheet('W12', 'Plattformar, del 2', ['stil', 'saker'], 4, 5, `
    Building pieces for floors in a game seen exactly from the side. Every row is one area of the mine and has four pieces: a left end, a middle piece that can be repeated, a right end, and a short separate ledge. The upper edge is perfectly straight and horizontal at the same height in every piece, and the pieces of a row fit together without a seam.`,
    zones([
      ['magma', 'magma forge: black basalt with glowing cracks and iron edges', ['left end', 'middle piece', 'right end', 'an anvil as a ledge']],
      ['kristall', 'crystal cathedral: polished violet stone with crystal edges', ['left end', 'middle piece', 'right end', 'an open archive drawer']],
      ['karna', 'abyssal core: riveted black iron with a row of red lamps', ['left end', 'middle piece', 'right end', 'a cogwheel lying flat']],
      ['rot', 'the roots: braided roots with earth and golden veins', ['left end', 'middle piece', 'right end', 'a big seed shell']],
      ['hjarta', 'the heart: warm green gel with a firm shiny skin and old cogwheels in it', ['left end', 'middle piece', 'right end', 'an open palm of gel']],
    ], 'golv'), { ratio: '4:3', key: 'bla', check: ['överkanten är rak och på samma höjd'] }),
  sheet('W13', 'Områdenas prylar, del 1', ['stil', 'saker'], 4, 5, `
    Things that make a mine feel lived in, for a game seen straight from the side. Every row is one area of the mine.`,
    zones([
      ['mynning', 'old mine', ['a helmet on a nail with a note without text', 'a coffee pot over a small fire', 'a shovel with a face scratched into it', 'a hanging lantern']],
      ['glod', 'glowwood', ['a mushroom that has grown through a boot', 'a glowing flower that closes', 'a snail with a lamp as its shell', 'hanging moss with drops of light']],
      ['frost', 'frost vault', ['a frozen miner\'s glove that waves', 'an icicle curtain', 'a snowman with a helmet and a worried face', 'a frozen lantern whose flame stands still']],
      ['syra', 'acid mire', ['a duck that has lost its colour', 'a bubbling barrel', 'a ladder that is half dissolved', 'a valve that drips']],
      ['stad', 'sunken town', ['a street lamp under water', 'a shop window with cakes', 'a rusty listening trumpet', 'a front door with a mat']],
    ], 'pryl'), { ratio: '4:5', key: 'magenta' }),
  sheet('W14', 'Områdenas prylar, del 2', ['stil', 'saker'], 4, 5, `
    Things that make a mine feel lived in, for a game seen straight from the side. Every row is one area of the mine.`,
    zones([
      ['magma', 'magma forge', ['a stack of saw blades', 'a bucket of glowing iron', 'a half finished sword stuck in a stone', 'a sausage on a stick over lava']],
      ['kristall', 'crystal cathedral', ['a pile of forms bound with crystal', 'an index box', 'a crystal with a light in it', 'an angel statue without a face']],
      ['karna', 'abyssal core', ['a red lamp on a cable', 'an oil can', 'a control panel with one big button', 'a robot arm that knits']],
      ['rot', 'the roots', ['a golden seed on a stalk', 'a lost mitten in a root', 'a mole with sunglasses', 'a root that has grown around a chair']],
      ['hjarta', 'the heart', ['a lantern embedded in green gel', 'an amber crystal', 'an old cogwheel overgrown with gel', 'a drop that is about to fall and does not want to']],
    ], 'pryl'), { ratio: '4:5', key: 'bla' }),
  scene('W15', 'Kartan över gruvan', ['stil', 'burken'], `
    A tall illustrated map of the whole mine, cut open from the side like an ant hill, painted on dark worn leather. From top to bottom ten areas lie on top of each other, each with its own colour and light: a village on the rim, the timbered mine mouth, a glowing mushroom forest, a vault of blue ice, a yellow green acid mire, a sunken town with a church tower, a forge of lava, a violet crystal cathedral, a black machine with a red eye, golden roots, and at the very bottom two warm green hands around a small light. One single winding shaft connects them all in the middle of the picture. No people, no text, no numbers.`,
    { ratio: '1:4', size: '4K', check: ['tio områden uppifrån och ner', 'ingen text'] }),
  strip('W16', 'Kvarnens gata, långt bort', ['gatan', 'stil'], `
    Panorama of the far side of the sunken town: a row of crooked timber houses half under green water, seen straight from the side in mist, a clock tower without a time, bridges, washing lines, a few lit windows. Everything is quiet, blue green and far away.`),
  strip('W17', 'Kvarnens gata, nära', ['gatan', 'stil'], `
    Panorama of the near side of the same sunken street, seen straight from the side: shop fronts, a bakery with light in the window, a lamp post under water, balconies, drain pipes, listening trumpets of rusty iron on the roofs with small red lamps. Wet roof tiles run along the lower edge from side to side as the surface to walk on.`),
  sheet('W18', 'Kvarnens gata, saker', ['gatan', 'saker'], 4, 4, `
    Things in a sunken town where nobody is allowed to make a sound. Seen straight from the side.`, `
    gata-tratt-sover: a rusty listening trumpet on a post, lamp off, drooping
    gata-tratt-lyssnar: the same trumpet raised, lamp yellow
    gata-tratt-horde: the same trumpet stretched forward, lamp red, trembling
    gata-oga-stangt: a round iron hatch in a ceiling, closed
    gata-oga-oppet: the same hatch open, a red eye behind it
    gata-klocka: a church bell in its frame
    gata-dorrkarm: a door frame standing alone, with a row of short pencil marks at a child's height, no letters
    gata-sang: a small bed with a knitted blanket, neatly made
    gata-tallrik: a stack of plates on the very edge of a shelf
    gata-katt: a china cat that is about to fall
    gata-mus: a mouse with a finger in front of its mouth
    gata-bro: a wobbly plank bridge
    gata-bat: a rowing boat
    gata-lykta: a street lamp that is reflected in water
    gata-skylt: a wooden shop sign without text, shaped like a pretzel
    gata-visselpipa: a boiling kettle that is just about to whistle`, { key: 'magenta' }),
  scene('W19', 'Radion', ['stil', 'gatan'], `
    Close-up of an enormous old radio set, seen exactly from the front and filling the picture, as the board for a small game. Dark wood, brass, frost at the edges. In the middle a wide empty window of dark glass with a thin light behind it, where the game will draw its waves. Under it to the left and right one large round knob each, empty in the middle, and between them five small round lamps in a row, not lit. Above the window a woven loudspeaker cloth with a mended hole. A coffee ring, a small photograph without a motif, a paper clip. No text and no digits anywhere.`, { check: ['fönstret är tomt', 'fem lampor', 'ingen text'] }),
  scene('W20', 'Bli röret', ['stil', 'burken'], `
    Cross-section of an acid plant, seen exactly from the side like a cut-open doll's house, as the board for a puzzle. Three rooms side by side with thick iron walls: to the left a tank full of glowing yellow green acid, in the middle a dark room with empty space for pipes, to the right a dry basin with a drain. Empty round holes in the walls where pipes can be connected, brackets, rivets, warning lamps, a work bench with a forgotten lunch. Clear, tidy, easy to read, with plenty of empty dark space in the middle room.`, { check: ['tre rum', 'mittenrummet är tomt'] }),
  sheet('W21', 'Rören', ['saker'], 4, 4, `
    Pipe pieces for a puzzle, seen exactly from the side, all with the same thickness, cut off straight, made of green painted iron with brass flanges and a small round window in the side.`, `
    ror-rakt: a straight horizontal pipe
    ror-lodratt: a straight vertical pipe
    ror-krok-1: a bend from left to down
    ror-krok-2: a bend from left to up
    ror-t: a T-piece
    ror-kors: a cross
    ror-spricka: a straight pipe with a crack, acid leaks out
    ror-lagat: a straight pipe with Vex squeezed into the crack as a gasket
    ror-ventil: a pipe with a red valve wheel, closed
    ror-ventil-oppen: the same pipe with the wheel turned, open
    ror-matare: a pipe with a pressure gauge without digits, the needle in the red
    ror-propp: a plug with a chain
    ror-sil: a drain with a grating
    ror-pump: a small pump with a handle
    ror-svall: a pipe that swells like a snake that has eaten
    ror-small: a pipe that has burst, in the shape of a flower`, { key: 'magenta' }),
  scene('W22', 'Personalaktens lucka', ['stil', 'saker'], `
    The counter of the personnel department, seen exactly from the front, as the board for a small game. A conveyor belt of worn rubber runs from the left edge to the right edge in the lower third, empty. Behind it a wooden counter with a small window with a grating, a brass bell, a green banker's lamp, three empty stamp stands in a row, a dead plant, a calendar without digits. On the wall hundreds of small drawers. Dusty light, grey green, one warm lamp.`, { check: ['bandet är tomt', 'tre tomma stämpelställ', 'ingen text'] }),
  sheet('W23', 'Personalaktens papper', ['saker', 'dodar'], 4, 3, `
    Papers and stamps from a personnel department that takes death very seriously.`, `
    akt-blankett-1: a form with empty lines and a small portrait of Vex as a pancake
    akt-blankett-2: a form with empty lines and a small portrait of Vex in slices
    akt-blankett-3: a form with empty lines and a small portrait of Vex frozen in ice
    akt-blankett-4: a form with empty lines and an empty portrait with a question mark shaped stain
    akt-smorgas: a sandwich that lies among the forms and pretends to be one
    akt-stampel-svart: a wooden stamp with a black handle
    akt-stampel-rod: a wooden stamp with a red handle
    akt-stampel-bla: a wooden stamp with a blue handle
    akt-avtryck-svart: a round black stamp print of a small tombstone, no letters
    akt-avtryck-rod: a round red stamp print of an empty chair, no letters
    akt-avtryck-bla: a round blue stamp print of a clock, no letters
    akt-korg: an overflowing wire basket, one eye looks out of it`, { key: 'gron' }),
  scene('W24', 'Polskan', ['stil', 'trappan'], `
    The village square at night as a stage for a small music game, seen straight from the front. In the middle stands one large empty wooden barrel with a skin stretched over it like a drum. Around it a half circle of trampled ground with chalk marks, long tables with plates, strings of lanterns that hang in five arcs, crooked houses with warm windows, and behind them the green glow from the hole. The lower third is dark and calm. Nobody is in the picture, but it looks as if everybody has just gone to fetch their instruments.`, { check: ['inga figurer', 'nedre tredjedelen är lugn'] }),
  scene('W25', 'Pannkaksköket', ['stil', 'folk'], `
    A small crooked kitchen in golden morning light, seen exactly from the front, as the board for a small game about pancakes. In the lower middle an iron stove with one free burner. High room with dark beams, an old pancake has been stuck to the ceiling for nine years. Shelves with jam jars, a clock without digits, a window toward the hole and the mountains, checked curtains, a table with six different chairs at the side. The middle of the picture, from the stove to the ceiling, is completely free. Nobody is in the picture.`, { check: ['fritt från spisen till taket', 'inga figurer'] }),
  sheet('W26', 'Pannkakor', ['saker', 'folk'], 4, 3, `
    Everything one needs for the most dangerous breakfast in the mine.`, `
    pk-smet: a bowl of batter with a whisk
    pk-panna: a cast iron frying pan seen from the side
    pk-ra: a pancake, pale, with bubbles, seen from the side and slightly from above
    pk-klar: a pancake, golden brown, seen from the side and slightly from above
    pk-brand: a pancake, black, smoking, disappointed
    pk-volt-1: a pancake in mid air, folded like a bird
    pk-volt-2: a pancake in mid air, seen from the edge, spinning
    pk-tak: a pancake stuck to a wooden ceiling, one corner loose
    pk-trave: a stack of eleven pancakes with jam and one lit candle
    pk-sylt: a jam jar without text, with a spoon in it
    pk-hand: Vex's mitten hand holding a fork
    pk-ansikte: a pancake that by pure chance looks like Vex`, { key: 'magenta' }),
  scene('W27', 'Friskvårdsrummet', ['stil', 'salen'], `
    An old recreation room for miners inside the mountain, seen straight from the front. Along the wall stand twelve home-made arcade machines built of mine timber, brass and bicycle parts, each one with its own dark empty screen: one has a cart wheel, one a radio dial, one a frying pan, one an operating lamp, one a drum, one a pair of pipes. Lanterns, a ping pong table with one half missing, a trophy shelf, a worn sofa with the imprint of somebody. Warm, inviting, a little sad.`, { check: ['skärmarna är tomma'] }),
  scene('W28', 'Vexikon', ['stil', 'saker'], `
    A thick, home-made encyclopedia lies open on a mossy stone table, seen straight from above and filling the picture. The pages are yellowed and stained with green slime, with empty frames drawn by an unsteady hand in ink: on the left page one big frame, on the right page six small ones, and empty lines beside them. Between the pages stick out a feather, a robot's antenna, a pressed mushroom, a tongue as a bookmark. In the corner an ink pot with an eye in it. Warm lamp light.`, { check: ['ramarna är tomma, ingen text'] }),
  sheet('W29', 'Det man snubblar över', ['saker', 'fiender', 'vex'], 5, 4, `
    Twenty strange encounters in a mine, each one shown by its one most important object or person.`, `
    ha-kropp: a dead green jelly that sits up and holds out its hand for its money
    ha-dorrar: two identical doors, one of them with a very long nose
    ha-hiss: a lift cage with a palm tree and a small loudspeaker
    ha-kistan: a chest with folded arms that shakes its head
    ha-bokhallaren: a briefcase that runs away on two thin legs
    ha-rummet: two identical vases, one of them winks
    ha-brollop: two spiders in a bridal veil and a top hat under an arch of bones
    ha-marknad: a market stall where the price tags are small hearts
    ha-skuggan: a black shadow of Vex without Vex
    ha-telefon: an old wall telephone that rings so hard that it jumps
    ha-golvet: a floor plank with one eye open
    ha-rals: a rail that comes out from under a door
    ha-stadat: a mop, a bucket and a floor that shines so much that it is dangerous
    ha-koren: five rusty trumpets singing, sheet music without notes
    ha-duell: two revolvers on a cushion, one cartridge each
    ha-semester: Gripper, the small yellow and black claw drone, in a deck chair with sunglasses
    ha-klockrum: a wall clock without digits with a door in it
    ha-knackar: a wall that bulges in the shape of a fist
    ha-strom: a blown fuse, smoke, two eyes in the dark behind it
    ha-lackan: a hole in a wall with a finger in it, water around it`, { ratio: '5:4', key: 'bla' }),
  sheet('W30', 'Tjugotvå lampor', ['folk', 'stil'], 6, 4, `
    Twenty-four small portraits of people who disappeared in a mine a hundred years ago and have slept ever since in green light. Head and shoulders, each one a real person with their own age, face, clothes and hint of a story, lit from below by their own lantern, soft green light behind them, eyes closed in the first two rows, just waking in the last two.`,
    `Signe: a young runner with a scarf and wind in her hair
    Hanna: a woman with a round face and open mouth who sings in her sleep
    Tore: a giant with tiny glasses
    Alfhild: a surveyor with a compass around her neck
    Isak: a boy who has lied about his age, far too large helmet
    Berta: a cook with flour on her cheek
    Olof: a man with an enormous beard with a bird's nest in it
    Marja: a woman with reindeer mittens and a knowing smile
    Gustav: a very thin man who still holds a sandwich
    Elin: a woman with a bandaged hand
    Frans: a man with an accordion strap
    Sigrid: an old woman with a pipe, nobody dares to wake her
    Nils: one of two twins, holding on to a spade
    Nisse: the other twin, who is not at all like him, holding on to the same spade
    Karin: a blaster with half an eyebrow
    Edvard: a foreman with a gold watch and a bad conscience
    Lova: a girl with a canary in her pocket
    Algot: a man who has slept with his hat over his face
    Ingrid: a carpenter with a pencil behind her ear
    Petter: a man who has just remembered that he left the stove on
    Aina: a nurse with an old-fashioned cap
    Viktor: a man with a love letter in his hand
    lampa-tom: only an empty lantern on a stone, no person
    lampa-okand: a dark outline of a person without a face, a question of light`.replace(/^(\s*)([A-ZÅÄÖ][a-zåäö]+):/gm, (_, s, n) => `${s}lampa-${n.toLowerCase()}:`), { full: true, ratio: '3:2', size: '4K' }),
  sheet('W31', 'Superkrafterna', ['maskiner', 'vex', 'stil'], 4, 2, `
    Eight superpowers, each one an upright poster-like painting of Vex at the exact moment he uses the power of a defeated giant. Enormous movement, strong diagonal, dark background.`, `
    kraft-borren: Vex as the tip of a gigantic drill of light, straight down through floor after floor, overjoyed
    kraft-vintern: Vex breathes out and everything turns to blue glass, a robot frozen in the middle of a sneeze
    kraft-grytan: Vex boils over, a wave of glowing green soup rushes down through the whole shaft with him surfing on top
    kraft-stadet: an anvil as large as a house falls out of the dark, Vex sits on it with his legs crossed
    kraft-spegelsalen: five Vex of violet crystal do exactly the same kick in five directions
    kraft-paragraf: Vex speaks into an old telephone, and behind him a hundred saw blades come down that are on his side
    kraft-jattevex: Vex as big as the whole room swallows everything, only his own surprised eyes are the same as always
    kraft-familjen: all the dead versions of Vex storm forward together, flat, sliced, frozen, boiled, holed, with Vex in front`, { full: true, ratio: '3:2' }),
  sheet('W32', 'Bossarnas hjärtan', ['maskiner', 'saker'], 4, 2, `
    Eight hearts of giants, each one beating, with a hint of whom they belonged to.`, `
    hjarta-borr: a heart of rusty iron with a small drill as its point
    hjarta-is: a heart of clear ice with an empty hollow in the shape of a drop
    hjarta-soppa: a heart of green glass full of bubbling soup
    hjarta-lava: a heart of black rock with lava in its cracks
    hjarta-prisma: a heart of violet crystal with small paper tabs
    hjarta-oga: a heart of riveted black steel with a tired red eye
    hjarta-fro: a golden seed that beats
    hjarta-mor: a soft heart of green gel with eleven small lights in it`, { key: 'bla' }),
  sheet('W33', 'De nya arterna', ['vex'], 4, 3, `
    Three new bodies for Vex. Same round dome, same big white eyes, same eyebrows and mitten hands, but another material. Every row is one species in the same four poses.`, `
    ferro-lugn: species Ferro, black magnetic liquid with sharp spikes that follow a magnetic field, silver highlights: calm, smiling
    ferro-glad: Ferro: laughing, the spikes standing straight up
    ferro-radd: Ferro: frightened, the spikes flat, coins stuck to him
    ferro-landar: Ferro: landing hard, flattened, the spikes like a crown
    eter-lugn: species Ether, pale blue white gas in the shape of Vex, nearly nothing, edges that dissolve: calm, smiling
    eter-glad: Ether: laughing, a cloud puffs out of his ears
    eter-radd: Ether: frightened, nearly blown away
    eter-landar: Ether: landing soft, spread out like mist
    elvan-lugn: species Eleventh Drop, mother of pearl with rose, gold and green shimmer and a warm light inside: calm, smiling
    elvan-glad: Eleventh Drop: laughing, small notes of light
    elvan-radd: Eleventh Drop: frightened, the light dimmed
    elvan-landar: Eleventh Drop: landing hard, rings of light`, { key: 'gron' }),
  sheet('W34', 'De elva som blir mytisk+', ['saker', 'vex'], 4, 3, `
    The eleven finest things in the whole game, and the drop that makes them what they are. All are made of living black oil with red and gold swirling in it, all have eyes, and all look at you with a mind of their own.`, `
    plus-hoppet: a coiled spring that is always about to jump
    plus-repet: a rope tied into a friendly knot that ties itself
    plus-landningen: a pair of soft knees with a ring of light
    plus-dashen: an arrow that has already arrived
    plus-pistolen: a clumsy little revolver, extremely proud
    plus-egetvapen: an anvil on which something without a name is waiting
    plus-nioar: a pocket watch whose hands hold hands
    plus-folkmassan: four small heads in one body
    plus-familjen: a framed group portrait of far too many Vex
    plus-hjartat: a heart that beats three times, waits, and beats twice
    plus-randen: a whole tiny village with lit windows in the palm of a hand
    plus-droppe: Mother's drop: a perfectly round drop of black, red and gold with one small sleeping face`, { key: 'bla' }),
]);
