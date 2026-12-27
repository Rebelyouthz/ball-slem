import { batch, sheet } from '../mall.mjs';

/** Two chests a sheet: every row is one chest in four states, always from the same angle. */
const pair = (id, name, a, b, o = {}) =>
  sheet(id, name, ['kistor', 'saker'], 4, 2, `
    Treasure chests that get their own way of opening. Every row is one single chest from the reference, seen from the front and slightly from above, always from exactly the same angle, at the same size and on the same foot line, so that the four pictures can be swapped for each other in an animation.`,
    `${a}\n${b}`, { key: 'magenta', same: 'The body of the chest is identical in all pictures of the same row.', check: ['kroppen är likadan i hela raden'], ...o });

export default batch(3, 'kistor', 'Kistorna, färgerna och stämpelklockan', 'Alla arton kistor får egna delar som rör sig, så att varje sort öppnas på sitt eget sätt. Och ramarna för de sju färgerna.', [
  pair('K01', 'Träkistan och guldkistan', `
    tra-stangd: the wooden chest, closed, bulging a little
    tra-kropp: the same wooden chest without its lid, empty inside, dark brown bottom
    tra-lock: only the lid of the wooden chest, seen from the same angle, one jelly tooth stuck in its front edge
    tra-skamt: a moth as big as a hand flies out of the open wooden chest, deeply offended`, `
    guld-stangd: the golden chest, closed, lock glowing
    guld-kropp: the same golden chest without its lid, a sea of gold coins to the brim
    guld-lock: only the lid of the golden chest, seen from the same angle
    guld-nyckel: the big golden key turning by itself in a loose lock, the lock with a tired little face that sighs`),
  pair('K02', 'Cyberkistan och den mytiska', `
    cyber-stangd: the cyber chest, a dark steel cube with heavy grey corner armour, glowing teal seams and a round dial in the middle of its front. Closed, with four small lock lamps around the dial, all red
    cyber-kropp: the same steel cube with its lid taken off, cold teal light inside
    cyber-lock: only the lid of the steel cube with its armoured corners, seen from the same angle, lifted straight up
    cyber-skamt: the same steel cube, closed, three lock lamps teal and one red, and the round dial hanging out on a spring with a party blower in its mouth`, `
    mytisk-stangd: the mythic chest, black stone with glowing violet cracks and golden corners, the lock is a violet gem in a golden setting. Closed, a black eyelid of stone shut over the gem
    mytisk-ogat: the same mythic chest, still closed, but the gem is a wide open violet eye that looks straight at us
    mytisk-kropp: the same mythic chest without its lid, violet light and a heartbeat inside
    mytisk-lock: only the curved lid of the mythic chest, seen from the same angle, with golden corners and violet cracks`, { key: 'gron' }),
  pair('K03', 'Matlådan och verktygslådan', `
    lunch-stangd: the tin lunch box, closed
    lunch-kropp: the same lunch box without its lid, a small treasure under a paper napkin
    lunch-lock: only the lid of the lunch box, seen from the same angle
    lunch-smorgas: a cheese sandwich with thin legs and arms running for its life, one slice of cucumber falling off`, `
    verktyg-stangd: the tool box, closed
    verktyg-oppen: the same tool box folded out in five tiers like a staircase, treasure on every tier
    verktyg-arm: only one of its folding tiers with the hinge arm, seen from the same angle
    verktyg-honnor: a hammer, a pair of pliers and a wrench standing at attention and saluting`),
  pair('K04', 'Organväskan och brevlådan', `
    organ-stangd: the cooled organ bag, closed, frost on the clasp
    organ-kropp: the same bag open, thick cold smoke, something red that beats among the ice cubes
    organ-lock: only the lid of the bag, seen from the same angle
    organ-finger: a pale jelly finger that sticks up out of ice cubes and beckons`, `
    brev-stangd: the letter box, closed, cheeks full
    brev-oppen: the same letter box with its mouth wide open, letters flying out
    brev-lucka: only the flap of the letter box, seen from the same angle
    brev-guld: a letter with a gold coin taped to the wrong side with far too much tape`),
  pair('K05', 'Musslan och kassaskåpet', `
    mussla-stangd: the giant clam, closed, one eye peeping out
    mussla-funderar: the same clam ajar, thinking hard, a bubble at the corner of its mouth
    mussla-oppen: the same clam wide open, pink tongue, a big pearl in the middle
    mussla-rap: the same clam right after a burp, relieved, small bubbles in the air`, `
    skap-stangd: the safe, closed, a dial and a wheel on the door
    skap-kropp: the same safe without its door, gold bars and an old photograph without a motif
    skap-dorr: only the door of the safe with dial and wheel, seen from the same angle
    skap-platt: the safe door lying flat on the ground with two small robot feet sticking out from under it`),
  pair('K06', 'Spargrisen och bikupan', `
    gris-star: the piggy bank, standing still, suspicious
    gris-springer: the same piggy bank running flat out to the right, all four legs off the ground, coins falling behind
    gris-fast: the same piggy bank caught and lifted up, astonished, legs still running
    gris-skarvor: the same piggy bank in five clean shards, coins in the middle, the face still astonished on the biggest shard`, `
    kupa-stangd: the beehive chest, closed, warm light in its cells
    kupa-oppen: the same hive lifted open in rings, honey threads, a treasure in the middle
    kupa-lock: only the top ring of the hive, seen from the same angle
    kupa-svarm: a swarm of glowing bees carrying a gold coin, a gem and a tiny crown together`, { key: 'bla' }),
  pair('K07', 'Kylskåpet och urverkskistan', `
    kyl-stangd: the small old fridge, closed, magnets on the door
    kyl-kropp: the same fridge without its door, the lamp is on, and a small green jelly creature sits on the shelf with its mouth full, caught in the act
    kyl-dorr: only the door of the fridge, seen from the same angle from the inside, with eggs in the rack
    kyl-arm: a green jelly arm that politely hands over half a sausage and a gold coin`, `
    ur-stangd: the clockwork chest, closed
    ur-kropp: the same clockwork chest without its lid, cogwheels in several layers, a treasure behind them
    ur-lock: only the lid of the clockwork chest with its clock face without digits, seen from the same angle
    ur-gok: a cuckoo on a spring, far too large, screaming`),
  pair('K08', 'Glasklockan och hjärtkistan', `
    glas-hel: the glass bell chest, whole, a treasure floating inside
    glas-sjunger: the same glass bell singing: thin rings of sound around it, the glass bends a little
    glas-spricker: the same glass bell full of cracks, light bursting out
    glas-skarvor: eleven clean shards of the glass bell flying outward in a ring`, `
    revben-stangd: the heart chest: a cage of ribs, closed, something beats inside
    revben-halv: the same cage of ribs with half of the ribs opened outward like fingers
    revben-oppen: the same cage of ribs fully open, the heart lies on velvet and glows
    revben-hjarta: only the heart, contracted, with small brass pipes`, { key: 'gron' }),
  pair('K09', 'Moderns hand och Tandkistan', `
    hand-knuten: the hand of green gel, closed around something that glows
    hand-halv: the same hand with two fingers opened
    hand-oppen: the same hand fully open, palm up, a small sun of light above it
    hand-vinkar: the same hand waving goodbye, a little sad`, `
    tand-stangd: the tooth chest, closed, teeth a little too clean
    tand-oppen: the same tooth chest with its mouth wide open, two rows of perfect white teeth, one of gold, a long tongue
    tand-biter: the same tooth chest in the middle of a bite, jumping off the ground
    tand-tandlos: the same tooth chest after losing its gold tooth, ashamed, lips folded in`),
  sheet('K10', 'Ramarna för de sju färgerna', ['saker', 'medaljer'], 4, 2, `
    Eight empty picture frames for things in a game inventory. Each frame has a completely empty hole in the middle, at least seventy percent of the width, and the hole shows the background. The shape tells how rare the thing is, so the shapes must be clearly different from each other.`, `
    ram-vanlig: common: a plain round ring of worn grey steel, two rivets
    ram-ovanlig: uncommon: a round ring of grey steel with a second ring of deep emerald glass inside it
    ram-sallsynt: rare: a square frame of cobalt blue enamel with silver corners
    ram-episk: epic: a hexagon of deep violet crystal held by dark metal claws
    ram-legendarisk: legendary: an eight pointed star of yellow orange gold with a sunburst
    ram-mytisk: mythical: a spiky ring of red hot metal, thorns pointing outward, glowing cracks
    ram-mytiskplus: mythical plus: a living ring of black oil with red and gold swirling in it, small sharp teeth on the inside and two eyes that look at you
    ram-tom: an empty slot: a thin dashed ring of old brass, dusty`, { key: 'bla', one: 'One empty picture frame for things in a game inventory, with a completely empty hole in the middle that shows the background.', check: ['hålet i mitten är helt tomt'] }),
  sheet('K11', 'Färgernas ljusklot', ['saker'], 4, 2, `
    Eight glowing drops of loot that fly out of a chest: thick wet gel with something precious in the middle, a bright highlight and a short tail to the left, as if they were flying to the right.`, `
    klot-vanlig: common, stone grey, a pebble in the middle
    klot-ovanlig: uncommon, emerald, a green spark in the middle
    klot-sallsynt: rare, cobalt blue, a snowflake of light in the middle
    klot-episk: epic, deep violet, a small lightning in the middle
    klot-legendarisk: legendary, yellow orange, a small sun in the middle
    klot-mytisk: mythical, red, a beating heart in the middle
    klot-mytiskplus: mythical plus, black oil with red and gold, an eye in the middle
    klot-okand: unknown, clear glass, smoke in the middle`, { key: 'bla' }),
  sheet('K12', 'Påsen på bordet', ['saker', 'folk'], 4, 2, `
    The bag with everything Vex has carried home, emptied on an operating table by the surgeon Skarv. Only the bag, his gloved hands and the things around it, seen from the front and slightly from above, always from the same angle.`, `
    pase-full: a big worn canvas bag tied with rope, bulging, something in it glows through the cloth
    pase-ror: the same bag moving, a dent pushed out from the inside
    pase-oppnas: the same bag being untied by two thin hands in black gloves
    pase-haller: the same bag turned upside down by the two hands, small things falling out
    pase-sist: the same bag, almost empty, stretched around one last glowing thing that does not want to come out
    pase-tom: the same bag, empty and flat, turned inside out, one fish bone
    hander-klapp: only the two black gloves, clapping politely
    hander-pincett: only the two black gloves, holding up a gold coin with tweezers`, { key: 'magenta' }),
  sheet('K13', 'Stämpelkortet', ['saker', 'vex'], 3, 3, `
    A time card that is stamped with the face. The stamps are wet green prints of Vex's face on nothing, like a rubber stamp in slime, each one a different day and a different mood. They are drawn as flat prints with one single green colour, uneven ink and small splashes.`, `
    kort-tomt: an old thick time card of yellowed paper with seven empty round fields in two rows, without any writing
    avtryck-1: print of Vex: half asleep
    avtryck-2: print of Vex: nose first, cheeks squashed
    avtryck-3: print of Vex: grinning
    avtryck-4: print of Vex: upside down
    avtryck-5: print of Vex: eyes crossed, tongue out
    avtryck-6: print of Vex: star eyes
    avtryck-7: print of Vex: enormous joyful scream, splashes far outside the ring
    klockans-mun: the time clock's round brass mouth, open, with a slime thread between its lips`, { key: 'magenta', same: 'All prints have the same size.' }),
  sheet('K14', 'Säsongskortet och Månadens medarbetare', ['saker', 'vex'], 4, 2, `
    Rewards for people who come back every day. Beautiful objects, slightly humiliating.`, `
    manadens-ram: an ugly golden picture frame with a small brass plate without text and an empty hole in the middle
    manadens-krans: a laurel wreath made of mine cable and two green leaves
    tarta-liten: a tiny birthday cake with one candle, the candle is a finger of jelly
    tarta-stor: a birthday cake as tall as a house with far too many candles, leaning
    kort-guldkant: a season card of black enamel with a gold edge and a small slime in relief
    kort-stampelhal: a conductor's hole punch in the shape of a jaw
    personal-bricka: a staff badge on a string with a blurred portrait of Vex, who moved
    fickur: a pocket watch of gold that lacks both hands and is proud of it`, { key: 'magenta' }),
]);
