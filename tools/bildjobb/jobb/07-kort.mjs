import { batch, sheet } from '../mall.mjs';

const card = (id, name, list) => sheet(id, name, ['kort', 'vex'], 4, 2, `
    Eight upgrade cards for a game. Each one is an upright painted scene in the mine with Vex as the hero, one single clear joke in the middle, drawn very large, with strong movement and a dramatic dark background, so that one understands the card on a small phone. Movement cards are lit in cyan, bounce cards in amber, weapon cards in green and violet, body cards in red and pink.`, list,
  { ratio: '3:2', full: true, one: 'One upgrade card for a game: an upright painted scene in the mine with Vex as the hero, one single clear joke drawn very large, strong movement, dramatic dark background.' });

export default batch(7, 'kort', 'Kort, reliker och skillträd', 'Trettiosex nya kort, åtta utvecklingar, tolv kort som i dag delar bild, femton reliker, trädets nya noder och de hemliga recepten.', [
  card('C01', 'Korten, blad 1: rörelse', `
    k13: (movement) SLIP: Vex rolls at full speed along a track of his own slime like a bobsleigh, cheeks blown back
    k14: (movement) DIZZY HEAD: Vex spins in the air with four faces at once in a ring, every face more dangerous than the last
    k15: (movement) TAXIMETER: Vex runs sideways with a rattling taxi meter on his back that spits out plasma lightning
    k16: (movement) LAST BUS: Vex falls like a comet from very high up with a briefcase, fist first, burning air around him
    k17: (movement) RUBBER SOLE: Vex kicks off from a wall and leaves a perfect springy shoe sole that still quivers
    k18: (movement) WET FEET: Vex skims across a lake of green acid like a flat stone, with a snorkel
    k19: (movement) HEADBUTT: Vex rams a robot with his forehead so that it flies backward into the next one, both with stars around them
    k20: (movement) SECOND WIND: Vex lets go of a glowing golden rope, time stands still around him, drops hang in the air`),
  card('C02', 'Korten, blad 2: rörelse och studs', `
    k21: (movement) INVISIBLE HOME: Vex tiptoes, nearly transparent, past three enemies who look in the wrong direction
    e13: (bounce) DOMINO: a flattened robot tips over the next, and the next, a long row of robots like dominoes, Vex blows on the first one
    e14: (bounce) BRUISES: the same poor robot with five bruises in a row, each bigger than the last, Vex swings his fist for the sixth
    e15: (bounce) CHEST LID: Vex lands beside a treasure chest and the lid flies off like a frisbee and hits a surprised bat
    e16: (bounce) HEAVY MOOD: Vex as heavy as a black iron ball, terribly offended, the ground cracks in rings around him
    e17: (bounce) ECHO STOMP: Vex has stomped, and a big transparent copy of him stomps on the same spot a second later
    e18: (bounce) TRAMPOLINE: Vex bounces for the third time on the same robot head, which has begun to look seasick
    e19: (bounce) CHURCH BELL: Vex hits a huge bronze bell with his own head, rings of sound freeze three enemies in mid step`),
  card('C03', 'Korten, blad 3: studs och vapen', `
    e20: (bounce) HAT SWAP: Vex bounces off an armoured robot wearing its shield as a hat, the robot feels its bald head
    e21: (bounce) NEIGHBOUR FEUD: two robots Vex has pushed into each other shout and pull each other's antennas, Vex eats popcorn
    b13: (weapon) HOT DOG: Vex fires so fast that the barrel glows red and a sausage on a stick is grilled over it
    b14: (weapon) DOUBLE STANDARDS: Vex with an angel on one shoulder and a devil on the other, one tiny bullet and one enormous bullet
    b15: (weapon) RECEIPT: Vex blows smoke from a revolver while a long paper receipt rolls out of a dead drone, a coin on top
    b16: (weapon) COME BACK: a glowing bullet goes through one enemy, makes a turn like a loyal dog and heads for the next
    b17: (weapon) FORKLIFT: a heavy shot lifts a fat robot high into the air like a forklift, Vex signals with two fingers
    b18: (weapon) COUGH ATTACK: Vex coughs up a green shock wave out of an empty gun, his eyes nearly out of his head`),
  card('C04', 'Korten, blad 4: vapen och kropp', `
    b19: (weapon) WRONG ADDRESS: a wall full of stuck bullets that hum and blink, an enemy walks by with a newspaper
    b20: (weapon) FIRE DRILL: Vex is on fire, runs and shoots at the same time, more pleased than frightened
    b21: (weapon) SAME TO YOU: a robot has shot Vex, and out of the hole in his belly comes a gun barrel that shoots back
    v13: (body) STOMACH: Vex cut open like a drawing, inside him neat shelves with hearts in jam jars
    v14: (body) SANDWICH: Vex bites into a sandwich as big as himself and his muscles swell out of it
    v15: (body) APPENDIX: a tiny stupid lump with crossed eyes follows Vex on a string and carries a coin three times too big
    v16: (body) SCAR TISSUE: Vex covered in stitches and plasters, bigger and prouder than ever, medals pinned into the scars
    v17: (body) COLD SWEAT: Vex sweats icicles while a saw blade stands almost still one centimetre from his nose`),
  card('C05', 'Korten, blad 5: kropp och de som delar bild i dag', `
    v18: (body) SOFT KNEES: Vex lands like a cushion in slow motion with rings of light, small hearts bounce up around him
    v19: (body) NEAR DEATH DISCOUNT: a shopkeeper in a purple coat hands Vex, who is a wreck with one eye hanging out, half a price tag
    v20: (body) HOME INSURANCE: a grave of jelly with a stiff thumb up, and a rain of gold coins that lands exactly in the hand
    v21: (body) THE HEIR: a dying Vex hands a glowing card to a brand new, very small Vex in a jam jar
    k6: (movement) LEG SWEEP: Vex lets go of his rope at the perfect moment and trips an entire row of running robots
    k7: (movement) CORPSE KICK: Vex kicks off from a robot that is just falling over, speed lines, the robot's last hurt look
    k8: (movement) BORROWED TIME: Vex steals the hand from a giant clock and runs with it, the clock face looks bewildered
    e6: (bounce) HEADHUNTER: Vex has his eyes on a row of heads far below like targets, tongue out, napkin around his neck`),
  card('C06', 'Korten, blad 6: de som delar bild i dag', `
    e7: (bounce) GRAVESTONE: Vex falls with a big gravestone in his arms, straight at an enemy who looks up and understands
    e8: (bounce) MEAT GRINDER: Vex bounces through a crowd of enemies like the screw in a meat grinder, nuts and springs in a spiral
    b6: (weapon) THE BUTCHER: Vex half dead, torn, with a mad grin and a butcher's apron, his weapon far too big
    b7: (weapon) DEATH RATTLE: a robot dies with its hand on its heart like in an opera, green acid sprays in a ring from its mouth
    b8: (weapon) SHORT CIRCUIT: Vex has connected his weapon to a wall socket with a fork, hair of lightning, tongue out
    v6: (body) STEEL HEART: a heart of riveted steel beats inside Vex so hard that it leaves dents outward
    v7: (body) BLOOD DONOR: Vex sits in a chair with a tube in his arm, gives a jar of green jelly and gets a bun
    v8: (body) GRAVE ROBBER: Vex digs in a heap of dead robots with a spade and a lantern, gold teeth shine, one of the robots helps him search`),
  card('C07', 'Utvecklingarna', `
    evo-korven: THE SAUSAGE: three dead robots have become one long sausage that Vex swings around his head like a lasso
    evo-valnaden: THE WRAITH: Vex dashes forward and leaves a pale ghost of himself that takes a sword in the belly and yawns
    evo-rivning: DEMOLITION FIRM: Vex in a yellow helmet falls through five floors at once, the floors land on the heads of everybody below
    evo-fuskbygget: BODGE JOB: Vex's overheated weapon is held together by tape, forks and prayers and shoots lightning in all directions
    evo-domaren: THE JUDGE: Vex bows on three heads while a jury of skulls holds up empty score cards and the audience throws presents
    evo-kassan: FUNERAL FUND: Vex rolls a heavy coffin like a bowling ball toward a group of enemies
    evo-brevet: REGISTERED LETTER: a letter with wings and a lit fuse politely knocks on the shoulder of a robot
    evo-arvslotten: THE INHERITANCE: only Vex's two eyes are left, they sail through the air in opposite directions, and two hands run to catch them`),
  sheet('C08', 'Relikerna', ['saker', 'vex'], 4, 4, `
    Sixteen strange relics that one finds at the bottom of a mine. Every one is an ordinary thing that has been through too much.`, `
    rel_tand: a big jelly tooth on a leather string
    rel_lock: the dented metal lid of a jam jar with checked cloth, a bomb-shaped bulge in it
    rel_knapp: a red button on a small brass box, a glass lid taped shut
    rel_termos: a half full thermos flask, steam, a chip in the cup
    rel_stoppur: a stopwatch without hands
    rel_rakna: an old mechanical calculator that has got stuck
    rel_sax: a large surgeon's scissors, second best, a plaster around one handle
    rel_handbok: a thick safety manual with a big bite taken out of it
    rel_kula: a shiny red Christmas bauble with a crack
    rel_lossom-ovre: an upper denture
    rel_lossom-nedre: a lower denture
    rel_burk: an empty jam jar, clean, with one drop of green left at the bottom
    rel_handtag: a brass door handle with a piece of door still attached
    rel_lampa: a miner's helmet lamp with a small number plate without a number
    rel_blomma: a small red flower that grows out of a lump of emerald jelly
    rel_portfolj: a leather briefcase that bulges with coins, a tie stuck in the lid`, { key: 'magenta' }),
  sheet('C09', 'Skillträdets nya noder', ['saker', 'vex'], 5, 4, `
    Twenty symbols for a skill tree. Each one is one simple object or a small Vex in emerald jelly, very easy to recognise when it is tiny. The six big choices have a ring of roots around them.`, `
    nod-fallskalle: Vex's head as a cannonball with a helmet
    nod-underlag: a cushion of slime
    nod-ingenbotten: (big choice) a hole with stars in it
    nod-sprangbrada: a skull as a diving board
    nod-hangtid: Vex hanging at the top of a jump with a small clock
    nod-barfota: (big choice) two bare jelly feet with wings
    nod-vatlina: a rope of slime with sharp drops
    nod-ledighand: one hand on a rope, one hand with a revolver
    nod-apan: (big choice) Vex upside down like a monkey in a rope
    nod-soppa: a bowl of thick soup with a heart
    nod-envis: a jelly fist that refuses to melt
    nod-masterverk: (big choice) a stitched up body with too many machine parts
    nod-efterklang: a bell with two shadows
    nod-pafyllning: a battery being filled by a small soul
    nod-enkula: (big choice) one single enormous bullet
    nod-stammis: a coffee cup with a stamp card
    nod-panta: a crushed crate and a violet shard
    nod-girigbuk: (big choice) a fat belly of gold coins
    nod-last: a padlock covered with roots
    nod-klar: a small green sprout that has just opened`, { ratio: '5:4', key: 'bla' }),
  sheet('C10', 'De hemliga recepten', ['saker', 'vapen'], 4, 3, `
    Twelve impossible things that come out of a melting pot when somebody has put exactly the right rubbish in it.`, `
    recept-kaninen: an angry little white rabbit on three wheels instead of three paws
    recept-garnityr: a gun stock made of two complete dentures, chewing
    recept-orkester: a drum magazine, a bell and an urn built into a tiny marching band
    recept-vinterlov: a snow globe with a frozen gun barrel out of it
    recept-guldkalv: a small golden calf that spits coins
    recept-stampel: an ink pad on legs with a stamp as its hat
    recept-reservarme: three tiny pistols on a line, hanging like washing
    recept-flygstol: a kitchen chair with a skateboard under it, a parachute and a gun pointing backward
    recept-tredjeogat: a sight with three different eyes, one of them would rather not
    recept-omelett: a frying pan with a fiery omelette, a small foot in it
    recept-soppa: a tin pot of green soup with a shoe
    recept-elvan: something small, grey and round, all alone, with one single hopeful eye`, { key: 'magenta' }),
]);
