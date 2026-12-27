import { batch, sheet } from '../mall.mjs';

const LOOK = `Weapons for a slime in a mine, seen exactly from the side with the muzzle to the right, always the same length and lying on the same line. Every row is one weapon in three qualities. Left, common: worn grey steel and wood, repaired with tape. Middle, legendary: the same weapon rebuilt with yellow orange gold, engraved, with a glowing chamber. Right, mythical: the same weapon as a dangerous living thing in black and red hot metal with glowing cracks, teeth or veins.`;
const three = (key, a, b, c) => `${key}-vanlig: ${a}\n${key}-legendarisk: ${b}\n${key}-mytisk: ${c}`;

export default batch(6, 'vapen', 'Vapen, delar och sammanfogningar', 'Tio vapen i tre utseenden, trettiosex nya delar som ska synas på vapnet, och de tolv blandningarna med egna namn.', [
  sheet('V01', 'Vapnen, blad 1', ['vapen'], 3, 4, LOOK, [
    three('pistol', 'the mine pistol of the reference (row 1, column 1): a clumsy yellow revolver, chipped paint, tape around the grip', 'with a golden drum, engraved barrel and a small bell', 'with a black barrel, red cracks, a clock face without digits instead of the drum'),
    three('hagel', 'the pulse shotgun of the reference (row 1, column 2): two wide barrels with orange light, a pump', 'with golden funnel barrels like a brass band', 'with five barrels like fingers, glowing red from the inside'),
    three('nalar', 'the smart needles of the reference (row 1, column 3): a white shell with a round hive of glowing needles in front, scratched', 'with golden needles like the crown of a queen bee', 'with black thorns, small red eyes between them'),
    three('rail', 'the railgun of the reference (row 1, column 4): three long black rails with small blue lightning', 'with golden rails and white light between them', 'with rails like a spine of black bone and a red beam that never quite goes out'),
  ].join('\n'), { ratio: '16:9', key: 'gron', same: 'Same light in every cell.', check: ['mynningen åt höger i alla rutor'] }),
  sheet('V02', 'Vapnen, blad 2', ['vapen'], 3, 4, LOOK, [
    three('trad', 'the monowire of the reference (row 2, column 1): a steel spool with thin red wire and a hook', 'with golden spools and a wire of light', 'with a red hot wire and jaws instead of hooks'),
    three('graviton', 'the graviton mortar of the reference (row 2, column 2): a fat short violet barrel, dented, a small dark ball floating in front of it', 'with golden rings around the barrel and a tiny galaxy in the ball', 'with a black mouth full of teeth that swallows the light around it'),
    three('sagar', 'the orbital saws of the reference (row 2, column 3): a round steel saw blade with a green slime core, two smaller blades beside it', 'with golden blades shaped like suns', 'with six black blades that have small angry faces'),
    three('barhuset', 'the morgue of the reference (row 2, column 4): a small brass coffin on a gun carriage with a skull as its muzzle', 'with golden handles, purple velvet, candles and a small bell', 'with the lid ajar, red light, four pale fingers over the edge, the skull awake'),
  ].join('\n'), { ratio: '16:9', key: 'bla', same: 'Same light in every cell.' }),
  sheet('V03', 'Harpunen, Snorkråkan och de sista två', ['vapen', 'vex'], 3, 4, LOOK + ' The two last rows are special and described one by one.', `${three('harpun', 'the harpoon: a whaling gun with a thick iron hook on a rope of slime', 'with a golden hook like an anchor and a silver reel', 'with a black hook with barbs and a red eye above the trigger')}
    ${three('snor', 'the snot cannon: a fat pump gun with a glass tank of bubbling green slime and a trunk-like nozzle', 'with a golden trunk and a glowing tank', 'with a nose of black metal with two red nostrils, dripping')}
    pistol-lever: the mine pistol at its absolute best: black oil with red and gold swirling in it, two eyes that look at you, a small satisfied mouth under the barrel, a drum with eleven chambers
    eget-lever: a unique weapon made of two others melted together: black oil with red and gold, two eyes of different size, too many teeth, very fond of its owner
    stommen: an unfinished weapon on the anvil: a bare frame of glowing iron with empty mounts for barrel, chamber, stock, sight and magazine
    krok-lina: only the harpoon's hook on a stretched rope of slime
    boende: a pale polite skeleton of cables and springs climbing out of a small coffin
    klibb: a fat glob of green slime stuck to nothing, with threads`, { ratio: '16:9', key: 'magenta' }),
  sheet('V04', 'Pipor, kamrar och kolvar', ['vapen'], 4, 3, `
    Weapon parts that can be screwed onto any weapon. Seen exactly from the side, the end that is screwed on to the left for barrels, the end that is screwed on to the right for stocks.`, `
    pipa-trombon: a barrel made of a trombone slide, brass, dented
    pipa-grenror: a barrel that splits into three pipes like an exhaust manifold
    pipa-baklanges: a barrel with one muzzle forward and one muzzle backward
    pipa-korkskruv: a barrel twisted like a corkscrew, sharp tip
    kammare-frost: a chamber with a frozen glass window, a snowball inside
    kammare-strom: a chamber with a copper coil and a small captured lightning
    kammare-agg: a chamber like an egg box, three spotted eggs, one hatching
    kammare-kontant: a chamber with a coin slot and a small cash drawer
    kolv-skateboard: a stock made of half a skateboard with two wheels
    kolv-fallskarm: a stock with a folded parachute in a canvas bag and a pull cord
    kolv-klubba: a stock that is a heavy wooden club with a nail in it
    kolv-tredjehanden: a stock with a third small mitten hand that already holds the trigger`, { key: 'magenta' }),
  sheet('V05', 'Sikten och magasin', ['vapen'], 4, 3, `
    Weapon parts that can be screwed onto any weapon, seen exactly from the side. Sights sit on top, magazines hang below.`, `
    sikte-pricken: a small open sight with one glowing green dot
    sikte-kikare: a long telescope with brass rings
    sikte-rontgen: a sight with a round screen on which one sees a bone
    sikte-vinkelhake: a sight made of a set square and a small mirror
    sikte-dodskalle: a sight in the shape of a small steel skull with one lens
    sikte-andetag: a sight with a tiny lung of glass that breathes
    sikte-skelogt: a sight with two small lenses that look in different directions
    sikte-glasoga: a sight with a glass eye in a brass socket
    magasin-trumma: a big round drum magazine
    magasin-snabbladdare: a ring of six cartridges with a spring handle
    magasin-fall: a magazine with a small weight on a string and an arrow pointing down
    magasin-sving: a magazine on a ball joint with a counterweight`, { key: 'magenta' }),
  sheet('V06', 'Magasin och berlocker', ['vapen', 'saker'], 4, 3, `
    Weapon parts that can be screwed onto any weapon, seen exactly from the side. The charms hang from a short ball chain.`, `
    magasin-sistakulan: a transparent magazine with five small cartridges and one that is much too large
    magasin-oppetsar: a magazine of soft beige rubber skin with a zip and a stitched wound
    magasin-reserv: a tiny spare pistol that is taped underneath
    magasin-hink: a small bucket without a bottom, light inside
    berlock-kanin: a rabbit's foot, a little bitten
    berlock-minivex: a tiny Vex in a chain, holding a tiny pistol
    berlock-bjallra: a brass bell with a heart shaped clapper
    berlock-hundbricka: two steel dog tags without text, one of them bent
    berlock-prislapp: a price tag of cardboard, empty, crossed out many times
    berlock-snoglob: a snow globe with a tiny mine tower in it
    berlock-mjolktand: a child's milk tooth in silver
    berlock-urna: a small black urn with a lid that does not quite close`, { key: 'magenta' }),
  sheet('V07', 'Tolv blandningar', ['vapen'], 3, 4, `
    Twelve unique weapons, each one two weapons that the blacksmith has melted into one. Seen exactly from the side with the muzzle to the right, always the same length. Dark steel, violet and gold, more detail than ordinary weapons, each one with one clear idea.`, `
    familjegraven: a brass coffin with a black hole in it, five small handles, a wreath
    nysningen: a double barrelled shotgun shaped like a nose, green slime at the nostrils, a handkerchief
    slakttraffen: a harpoon gun with five hooks on five ropes, all pulling in different directions
    tandtraden: a bow of thin sticky green thread between two giant teeth
    alternativmedicin: three round saw blades set with acupuncture needles, a small calming plant
    blodpuddingen: a fat mortar with a round black saw blade as its projectile, like a slice of sausage
    fjarrkontrollen: a long railgun with a hook at the muzzle and one enormous red button
    testamentet: the mine pistol built into a small coffin with a wax seal
    halsbrannan: a snot cannon whose throat glows red and white hot
    brannasslan: a launcher with needles on long thin burning threads like a jellyfish
    ankdammen: a harpoon with a small coffin as its hook, and a brass duck on top
    envisheten: two mine pistols melted into one, looking in the same direction, stubborn`, { ratio: '16:9', key: 'gron', check: ['mynningen åt höger i alla rutor'] }),
  sheet('V08', 'Egenskaperna', ['saker'], 6, 6, `
    Thirty-six small symbols for properties of things, six for each element, made of enamel and gel, simple and very easy to tell apart when they are tiny. No frames around them.`, [
    ['blixt', 'yellow lightning', ['static hair standing on end', 'two links with a spark between them', 'a wide awake eye with lightning', 'a small shield that charges a battery', 'three dots joined by lightning', 'a trembling hand on a trigger']],
    ['magma', 'glowing orange lava', ['a red hot barrel', 'a footprint of embers', 'a grenade shaped bubble', 'a glowing lump that lights up the dark', 'a flame under water', 'a slice of toast']],
    ['syra', 'yellow green acid', ['a mouth that eats a bone', 'a slippery puddle with a skid mark', 'a shield with holes', 'a rising dough in a jar', 'a sneezing germ', 'a bullet stuck in chewing gum']],
    ['krono', 'cobalt blue time', ['an hourglass that lies down', 'a clock with an echo', 'a clock hand that turns backward', 'a snail with a clock as its shell', 'a borrowed clock with a string', 'a sleeping fist']],
    ['kinetik', 'white and red motion', ['a flexed little arm with a medal', 'a heavy weight that falls', 'a wheel with speed lines', 'a bouncing ball', 'a magnifying glass with an ear', 'a banana peel']],
    ['kristall', 'teal crystal', ['a greedy hand of crystal', 'a glittering eye', 'a sharp splinter', 'an empty cartridge with a crown', 'two mirrored drops', 'a price tag of diamond']],
  ].flatMap(([k, m, l]) => l.map((t, i) => [`eg-${k}-${i + 1}`, `${m}: ${t}`])), { ratio: '1:1', key: 'magenta' }),
]);
