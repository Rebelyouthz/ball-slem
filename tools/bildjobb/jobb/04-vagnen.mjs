import { batch, scene, sheet, strip } from '../mall.mjs';

export default batch(4, 'vagnen', 'Malmbanan och Operationen', 'De två första avstickarna. Vagnåkningen från sidan och framifrån, och operationen där Vex opererar sig själv.', [
  strip('M01', 'Malmstationen', ['stil', 'vagnen'], `
    Panorama of an abandoned ore station inside the mountain, for a level that is played from left to right and upward. Loading cranes, chutes, iron stairs, empty mine carts on a siding, a control cabin with a broken window and one lamp that still works, ropes and pulleys, thick dust in slanting light. Far to the right the rails disappear into a dark tunnel mouth.`),
  strip('M02', 'Backen', ['stil', 'vagnen'], `
    Panorama of a steep timbered mine gallery seen from the side, without any rails or carts in it. Rows of heavy timber frames, lanterns that hang at different heights, old warning lamps, wet rock, small side tunnels, a bell on a rope. Teal shadows and orange light.`),
  strip('M03', 'Bron', ['stil', 'vagnen'], `
    Panorama of an enormous silent cavern, seen from very far away. A thin and endlessly long wooden trestle bridge crosses it from edge to edge in the lower third, small as a line of matches, with a few tiny lanterns on it. Far below lies soft emerald light like a sea, and slow mist. High above hang roots and one single beam of light. The picture is calm, vast and a little holy.`),
  strip('M04', 'Berg-och-dalbanan', ['stil', 'vagnen'], `
    Panorama of a gigantic cavern for a wild chase, seen from the side: giant rusty cogwheels half sunk in the rock, waterfalls, the skeletons of old wooden rail towers in the far distance, crystals that glow teal, bats, columns of steam, sparks that fall from far above. Strong depth in three layers: dark silhouettes in front at the edges, the machinery in the middle, light and mist at the back.`),
  scene('M05', 'Stupet', ['stil', 'vagnen'], `
    Side view of the place where the rails end. From the left a wooden trestle runs out over nothing and is torn off in the middle of the picture, planks and rails bent downward. To the right there is only open air, falling dust and, far below, a green glow. A lonely lamp still blinks on the last beam. Nobody is in the picture. Huge quiet space, a feeling in the stomach.`, { check: ['ingen vagn och ingen figur'] }),
  scene('M06', 'Åtta dörrar', ['stil', 'vagnen'], `
    View straight ahead from a mine cart that rushes along the rails toward a pair of heavy iron doors that cover the whole gallery. The doors are beaten, patched and painted with a yellow and black warning pattern, and in the middle of them is a round sign without letters: a small falling slime creature with its arms up. Two red lamps blink above. The rails run from the bottom centre straight to the middle of the doors. One point perspective, symmetrical, speed in the light.`, { check: ['rälsen går rakt mot mitten', 'inga bokstäver på skylten'] }),
  scene('M07', 'Tunneln framifrån', ['stil', 'vagnen'], `
    View straight ahead into a dark mine gallery, seen from a mine cart in full speed. Three parallel pairs of rails run from the bottom edge to one vanishing point exactly in the middle of the picture. Timber frames come one after the other like rings, lanterns hang on both sides, the rock is wet and catches green light from below in the foreground. The vanishing point itself is black. One point perspective, perfectly symmetrical, nothing in the way on the rails.`, { check: ['tre spår', 'mitten är svart', 'symmetriskt'] }),
  scene('M08', 'Isväggen', ['stil', 'vagnen'], `
    View straight ahead: the rails run straight into a wall of thick blue ice that closes the whole gallery. Deep inside the ice one can see frozen lanterns, a frozen pickaxe and the frozen outline of an old mine cart whose passenger still waves. The ice glows pale teal from behind, frost creeps along the timber frames, and the orange light of our own lamp is reflected in the middle of the wall. One point perspective.`),
  sheet('M09', 'Vagnen från sidan', ['vagnen', 'saker'], 4, 2, `
    One and the same rusty mine cart seen exactly from the side, always at the same size, standing on the same level, without rails and without passenger. It loses parts from picture to picture. The wheels are painted, but can be cut out because nothing covers them.`, `
    vagn-hel: the cart whole: riveted iron tub, wooden buffers, brass lantern in front, two big wheels
    vagn-buckla: with dents and a crooked lantern
    vagn-hal: with a hole in the side through which one sees the other side
    vagn-utan-front: the front plate is gone, the lantern hangs in its wire
    vagn-halv: only the bottom, the back plate and one side are left
    vagn-planka: only a plank with two wheels and one proud lantern
    vagn-hjul: only one loose wheel with a bent axle
    vagn-glod: the cart whole, wheels red hot, sparks under it, the paint blistering`, { key: 'magenta', check: ['samma storlek och samma höjd i alla rutor'] }),
  sheet('M10', 'Vex i vagnen, bakifrån', ['vex', 'vagnen'], 4, 2, `
    Vex in his mine cart, seen from directly behind, as in a racing game: the back wall of the iron cart below and his round emerald jelly back above it. Always the same camera and the same size.`, `
    bak-rak: sitting straight, hands on the edge
    bak-vanster: leaning hard to the left, the cart on two wheels
    bak-hoger: leaning hard to the right, the cart on two wheels
    bak-duck: flat as a puddle, only the top of his head and two eyes on stalks looking over the front edge
    bak-hopp: in the air, the cart lifted from the ground, Vex floating a little above his seat
    bak-skjut: aiming forward with a revolver in one hand, muzzle flash
    bak-tittar: turned around toward us, frightened, mouth open
    bak-tom: the cart empty, only a wet green spot on the seat`, { key: 'magenta' }),
  sheet('M11', 'Rälsen', ['vagnen', 'saker'], 4, 3, `
    Building pieces for a wooden railway in a mine, seen exactly from the side, so that they can be put together like a toy train. The rail is always at the same height in the cell and equally thick.`, `
    rals-rak: a straight piece: rusty rail on wooden sleepers, cut off straight at both edges
    rals-bock: the same straight piece on a high wooden trestle with cross beams
    rals-slut: the end of a rail, torn off and bent downward to the right, splinters
    rals-borjan: the beginning of a rail on the other side of a gap, torn off, bent to the left
    rals-buffert: a buffer stop with two wooden buffers and a red lamp
    rals-vaxel: a rail switch with a big lever and a counterweight
    rals-krok: an iron hook in a beam that hangs from a chain, for ropes
    rals-skylt: a round warning sign on a post, a picture of a cart and a downward arrow, no letters
    rals-lykta: a lantern on a crooked post
    rals-klocka: a warning bell with a small hammer
    rals-pelare: a single tall wooden pillar for a trestle
    rals-ramp: a short wooden ramp that points upward to the right`, { key: 'magenta' }),
  sheet('M12', 'Hinder från sidan', ['vagnen', 'saker', 'fiender'], 4, 3, `
    Things that stand in the way of a mine cart, seen exactly from the side.`, `
    hinder-bjalke: a low hanging beam with the green, flat and very surprised print of the last passenger
    hinder-stock: a thick log on two chains, swinging
    hinder-lador: a stack of crates in the middle of the track, one of them with small feet
    hinder-dynamit: a bundle of dynamite on a post, fuse not lit
    hinder-lyktor: a string of low hanging lanterns
    hinder-dorr: a swinging iron door seen from the side, half open, in its frame
    hinder-sten: a boulder that has just begun to roll
    hinder-kugghjul: a cogwheel that comes up through the floor
    hinder-forfoljare: a mine cart full of green larvae from the reference (row 1, column 1), all of them furious, one holding a steering wheel that is not connected to anything
    hinder-forfoljare-kraschar: the same cart on its nose, the larvae flying out in a neat arc
    hinder-fladdermus: a bat hanging in the way, asleep, with a sleeping cap
    hinder-tuta: a big brass horn on a post that blows steam`, { key: 'magenta' }),
  sheet('M13', 'Hinder framifrån', ['vagnen', 'saker'], 4, 3, `
    Things that come rushing straight at the player in a dark tunnel, seen exactly from the front.`, `
    fram-kugghjul: a rusty cogwheel, flat toward us, standing between the rails
    fram-svarm: a swarm of bats with small glowing eyes flying toward us
    fram-bjalke: a beam across the whole width at head height, with the print of a face
    fram-stalaktiter: a row of stalactites that hang from above
    fram-tunna: a barrel of dynamite on the rails with a painted skull that smiles
    fram-kedja: a heavy hook on a chain, swinging toward us
    fram-gron: a signal lamp on a post, green
    fram-rod: a signal lamp on a post, red
    fram-angpuff: a round cloud of steam that shoots out from the side
    fram-mynt: a ring of seven gold coins, floating
    fram-vagn: another mine cart coming the wrong way, an old skeleton of cables waving from it
    fram-get: a goat on the rails, chewing, completely calm`, { key: 'magenta' }),
  sheet('M14', 'Stationens spakar och skrot', ['vagnen', 'saker'], 4, 3, `
    Machinery from an abandoned ore station, seen from the front.`, `
    spak-1-upp: a tall iron lever with a yellow handle, up, above it an empty enamel sign
    spak-1-ner: the same lever, pulled down
    spak-2-upp: a tall iron lever with a blue handle, up, above it an empty enamel sign
    spak-2-ner: the same lever, pulled down
    spak-3-upp: a tall iron lever with a red handle under a dusty glass hood, above it an empty enamel sign that has been screwed on with far too many screws
    spak-3-ner: the same red lever, pulled down, the glass hood broken
    station-ratt: a big iron wheel for a sluice gate
    station-lucka: a chute with an iron flap, a little ore falling out
    station-hytt: a small control cabin on legs, a chair behind the window, a cup of coffee that still steams after nine years
    station-tavla: a tariff board of black enamel with empty lines and a small hook for each line
    station-biljett: a ticket machine with a slot like a mouth
    station-klocka: a station clock without digits, both hands pointing at each other`, { key: 'magenta', check: ['skyltarna är tomma'] }),
  scene('M15', 'Operationen', ['stil', 'kliniken', 'vex'], `
    Straight down view of an operating table in a crooked clinic, as the background for a small game about precision. Vex lies on his back on the white table and fills the whole middle of the picture as a big glossy emerald dome, both hands in the air, looking up at us with one eye closed and one eye wide open. A dotted line in black ink runs in a curve across his belly. On both sides stand steel trays with instruments, a jar with loose eyes, a stitched cushion and a cup of coffee. A round surgical lamp throws hard white light from above and leaves the corners in deep teal shadow.`, { check: ['magen är fri i mitten', 'en streckad linje, ingen text'] }),
  sheet('M16', 'Fem lager Vex', ['vex'], 3, 2, `
    Six close-ups into the inside of a jelly creature, layer by layer, as backgrounds for an operation. Each one fills its whole square, seen straight from above, with soft light from the middle and darker edges.`, `
    lager-1-hinnan: the skin: thick glossy emerald jelly with small freckles, a scar and one hair
    lager-2-bubblorna: bubbles of all sizes with lost things in them: a coin, a button, a tooth, a fish
    lager-3-ljuset: glowing threads of light like a net of nerves in clear green gel
    lager-4-skrotet: dark heavy gel with screws, a spring, half a key and a fork
    lager-5-hjartat: a small round chamber with a warm golden glow and an empty bed of gel where a machine heart will be placed
    lager-6-stygn: the skin again, closed with crooked black stitches and a bow`, { full: true }),
  sheet('M17', 'Operationsbordet', ['kliniken', 'saker'], 4, 3, `
    Instruments and accidents from Skarv's clinic, seen straight from above.`, `
    op-skalpell: a scalpel of worn steel
    op-klamma: a clamp that holds a wound open
    op-nal: a curved needle with black thread
    op-oga: a loose eye with a green iris and a short wet string, rolling
    op-handduk: a folded towel with one green print of a hand
    op-krom-1: a glass flask with blue lightning in it, a machine part for the belly
    op-krom-2: a coil of copper that glows, a machine part for the belly
    op-krom-3: a black bolt with hydraulic tubes, a machine part for the leg
    op-bedovning: a wooden mallet with the word for sleep replaced by a drawing of stars
    op-spegel: a round hand mirror, somebody has kissed it
    op-plaster: a sticking plaster in the shape of a cross
    op-godis: a lollipop for brave patients, licked once`, { key: 'magenta' }),
]);
