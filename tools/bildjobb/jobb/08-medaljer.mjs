import { batch, sheet } from '../mall.mjs';

const medal = (id, name, colour, list) => sheet(id, name, ['medaljer', 'vex'], 3, 3, `
    Nine medals in the same series as the reference: round enamel plaques, always the same size, with a heavy gold rim and four rivets. The enamel is ${colour}. In the middle a small scene with Vex or an object, painted very clearly, that bursts a little over the rim.`, list,
  { key: 'bla', one: `One medal in the same series as the reference: a round enamel plaque with a heavy gold rim and four rivets. The enamel is ${colour}. In the middle a small, very clear scene that bursts a little over the rim.`, check: ['alla nio är lika stora och runda'] });

export default batch(8, 'medaljer', 'Medaljer, stunts, brev och säsonger', 'Sjuttiotvå medaljer i samma serie som i dag, femton stunts, Personalavdelningens ärenden, klausulerna, drömmarna och första säsongens saker.', [
  medal('A01', 'Medaljer: döden', 'deep black with a green shimmer', `
    md-gravitationen: Vex flat on the ground beside an apple that looks very innocent
    md-tvadimensionell: Vex as flat as a playing card, seen from the side, only two eyes stick out
    md-pappersskada: a sheet of paper with a tiny bite, one green drop, a huge dramatic plaster
    md-treratters: three plates: a bowl of lava, a bowl of acid, a bowl of soup with an eye
    md-jubilar: a cake with a jelly hand sticking out of it, one candle
    md-sanara: a hand that reaches for a door and is one centimetre too short
    md-albumet: a thick photo album that overflows with green
    md-enavhundra: a ghost that sneezes itself back to life
    md-sammastalle: a hole in the ground in the shape of Vex, and Vex on his way down in exactly the same hole`),
  medal('A02', 'Medaljer: landningen', 'deep teal', `
    ml-ingensagdet: Vex in a perfect landing in total darkness, only two eyes and a ring of light
    ml-kattunge: Vex with cat ears landing on all fours
    ml-nioliv: nine small Vex in a ring, one of them already an angel
    ml-tyst: Vex in socks beside a sleeping mouse
    ml-aggskal: Vex on tiptoe on one whole egg
    ml-langdag: Vex falling and falling with a cup of coffee and a newspaper
    ml-helaskalan: a xylophone with eight keys from grey to gold, Vex bounces on them
    ml-grannarna: a floor with a dent and three angry brooms that knock from below
    ml-famn: a giant green hand that catches Vex as if he were a feather`),
  medal('A03', 'Medaljer: stilen', 'deep violet', `
    ms-ansvarig: Vex signs his name in the air with his whole body
    ms-sekundvisaren: Vex stands on the second hand of a clock and keeps his balance
    ms-alltpaengang: Vex with ten arms, each one doing something different
    ms-repkonstnar: a rope of slime in the shape of a perfect bow, Vex in the middle
    ms-takpanna: Vex hangs from the ceiling and reads the paper
    ms-tretva: three big round dots, a gap and two small round dots of light around a heart
    ms-helaboken: a book of tricks that does a somersault itself
    ms-slutnumret: Vex upside down in a somersault with one foot on the nose of a giant machine
    ms-ingenpaus: Vex in flames riding on a burning lightning`),
  medal('A04', 'Medaljer: kistorna', 'deep orange', `
    mk-flyt: three chests that open while Vex flies past without looking
    mk-densprang: a pink piggy bank in full flight with Vex on its back
    mk-sjutton: a pyramid of all kinds of tiny chests
    mk-overtaket: a red light through a floor hatch
    mk-oturen: ten grey chests and a crying Vex, the eleventh glows behind his back
    mk-manadens: a framed portrait of Vex with crossed eyes
    mk-dentittade: a dark chest with an open eye that winks
    mk-handihand: a giant green hand and a tiny green hand that hold each other
    mk-intekista: a chest with teeth that has bitten into Vex, who pretends that nothing has happened`),
  medal('A05', 'Medaljer: verkstaden', 'deep cobalt blue', `
    mv-forstastjarnan: a hammer that knocks a small star into a pistol
    mv-paletten: a fan of seven drops in grey, green, blue, violet, gold, red and black
    mv-livsverk: a monstrous weapon with a christening ribbon
    mv-stamkund: a melting pot with a coffee cup hanging on its rim
    mv-envishet: two yellow revolvers that have married
    mv-syskonkarlek: two machine hearts sewn together with a bow
    mv-bipacksedel: Vex with a thermometer, spots and three eyes, reading an endless leaflet
    mv-kocksmastare: a chef's hat on a cauldron that spits sparks
    mv-elvaavelva: eleven small stars of black oil, red and gold in a ring`),
  medal('A06', 'Medaljer: byn', 'warm red', `
    mb-valkommen: seven tiny lit houses on the rim of a hole
    mb-strumpor: a pair of dry woollen socks on a line above a lake of acid
    mb-goran: a green larva with a party hat, extremely alive
    mb-polska: Vex and an old man in yellow oilskins dancing with their hands on their hips
    mb-sjuvarv: a pancake that spins above a frying pan
    mb-tackhalet: a black hole with a bunch of flowers beside it
    mb-gransamja: five very different hands on top of each other
    mb-stationer: an old radio with five small lights lit
    mb-allahemma: a tree of miner's lanterns, all lit`),
  medal('A07', 'Medaljer: djupet', 'deep blue black', `
    mj-hel: Vex without a single scratch, sparkling clean, with a bow tie
    mj-utanfor: a map with an ordinary edge, and Vex's leg that steps over it
    mj-botten: a tiny Vex at the bottom of a gigantic shaft, planting a flag
    mj-vilkenbotten: the same flag, and beside it a new even deeper hole
    mj-tillsvidare: a contract with fourteen seals and a chain
    mj-klart: a book that closes, a small light in it
    mj-engangtill: the same book that opens itself again
    mj-drommar: a sleeping giant face of green gel with twelve small stars
    mj-tiotusen: Vex with a long white beard, still falling`),
  medal('A08', 'Medaljer: dumheterna', 'mustard yellow', `
    mu-rorej: a red button with the print of a mitten hand
    mu-raktpasak: a letter of resignation that burns
    mu-talamod: Vex on a bench beside a friend he has built of slime
    mu-ko: a skeleton of cables with a telephone at its ear
    mu-felhatt: Vex with a tiny robot helmet that is not his
    mu-grannen: Vex and a robot side by side on a bench, both terribly embarrassed
    mu-blunda: Vex in a blindfold landing perfectly
    mu-spelman: Vex blowing into a rusty drain pipe as if it were a flute
    mu-kaffet: a repaired coffee machine with a medal of its own`),
  sheet('A09', 'Stuntsen', ['vex', 'saker'], 4, 4, `
    Sixteen small key poses of Vex in the middle of a stunt, for a book of tricks. Strong silhouettes, exaggerated stretching, the path of the movement shown by a thin trail of slime.`, `
    st-skrivmaskin: Vex zigzags between two walls, five prints
    st-tvattmaskin: Vex rotates like laundry in a drum
    st-tennis: Vex hits a bullet back with a small round shield like a tennis racket
    st-omlott: Vex in a rope under one saw blade and over the next
    st-smorgasbord: Vex with three different enemies in his belly, a fork in his hand
    st-telegrafen: Vex bounces in a rhythm, three prints, a gap, two prints
    st-hiss: Vex spread out like a sail on a column of steam
    st-tapetseraren: three flat robots on the wall like wallpaper, Vex smooths them out with a brush
    st-platsbyte: two half Vex changing places in mid air, high five
    st-vaktmastaren: Vex hanging above an empty room with a mop, the floor untouched
    st-frimarket: Vex bounces on a press on its way up
    st-utanbiljett: Vex jumps over a hole beside a flying mine cart
    st-matsack: Vex spits a robot at another robot
    st-nattvandring: Vex sneaks in the dark, only the whites of his eyes
    st-punkt: Vex lands on the head of a gigantic machine like a full stop
    st-hemlig: only a question mark shaped trail of slime, no Vex`, { key: 'magenta' }),
  sheet('A10', 'Personalavdelningens ärenden', ['saker', 'fiender', 'vex'], 4, 3, `
    Twelve pointless jobs from a personnel department that has not had any staff for nine years.`, `
    pa-inventering: saw blades on a string with small tags, one of them runs away
    pa-riskbedomning: a clipboard falling through the air, a pen after it
    pa-skyltning: a yellow warning sign without text, a hole in the floor right behind it
    pa-enkat: a clipboard with three smileys, all of them angry, and a hammer
    pa-brandovning: a fire extinguisher that is itself on fire
    pa-hittegods: a cardboard box with three loose eyes that look in different directions
    pa-praktikanten: Goran, the smallest green larva in the world, with a far too large yellow helmet and a lunch bag, thrilled about everything
    pa-kaffemaskinen: a coffee machine with boxing gloves
    pa-arkivering: a paper in a plastic sleeve held high above a lake of acid
    pa-friskvard: a sweat band and a medal of sweat
    pa-avgangssamtal: two chairs opposite each other, one tiny and one as large as a house
    pa-uppsagning: a pen on a velvet cushion, a red stamp`, { key: 'magenta' }),
  sheet('A11', 'Klausulerna', ['saker', 'medaljer'], 4, 4, `
    Sixteen wax seals for an employment contract. Dark red sealing wax, uneven edge, a clear symbol pressed deep into the wax, a little gold dust.`, `
    kl-1: a saw blade with speed lines
    kl-2: a crossed out lunch box
    kl-3: many small heads close together
    kl-4: an ear
    kl-5: a skating foot
    kl-6: a candle that has gone out
    kl-7: one single heart
    kl-8: a claw that takes half a coin
    kl-9: a closed shop shutter
    kl-10: two hands that swap a pistol for a trumpet
    kl-11: an eye on a stalk
    kl-12: a larva in a helmet
    kl-13: two giants side by side
    kl-14: an empty hand of cards
    kl-tom: a blank round seal without a symbol
    kl-alla: a large seal with a chain, a crown and a tear`, { key: 'gron' }),
  sheet('A12', 'Mors tolv drömmar', ['kon', 'vex'], 4, 3, `
    Twelve dreams of a sleeping giant of green gel. Small soft paintings with rounded shapes, gold and emerald light, a little frightening, very beautiful.`, `
    drom-uppner: the mine upside down, Vex walks on the ceiling among hanging houses
    drom-mjukt: everything is made of cushions, even the saw blades
    drom-jattarna: Vex as small as a crumb between the feet of giant beetles
    drom-rep: no floor at all, only a forest of ropes
    drom-tysta: a grey soundless world where the only colour is Vex
    drom-goran: everybody is a green larva in a yellow helmet, even the bosses
    drom-kvallen: the village square the evening before the accident, everybody whole, light in all the windows
    drom-vatten: the whole mine under clear green water, fish of light
    drom-baklanges: broken things fly together again, Vex runs backward
    drom-gratis: a shop where everything is free and the shopkeeper cries
    drom-stjarnor: the bottom of the shaft is a night sky, Vex falls among stars
    drom-frukost: a breakfast table as large as a landscape, Vex skates on butter`, { full: true, ratio: '16:9' }),
  sheet('A13', 'Säsong 1: Provanställning', ['vex', 'saker'], 4, 4, `
    Sixteen rewards for a jelly creature on his first job. Clothes are shown alone, without anybody in them, seen from the front, shaped for a round body without shoulders.`, `
    s1-hjalm: a yellow hard hat several sizes too large
    s1-klister: a round name sticker without text, curling at the edge
    s1-stallning: a revolver painted like scaffolding, with tiny planks and poles
    s1-overall: a blue work overall made for somebody with shoulders
    s1-fikarast: a cup of coffee doing a somersault with its saucer
    s1-sagspan: a cloud of saw dust with wood shavings, a trail
    s1-varsel: a revolver in a high visibility vest
    s1-truckkort: a flashing yellow warning light with a horn
    s1-krita: a chalk outline of a jelly body, a piece of chalk beside it
    s1-mustasch: a splendid black moustache
    s1-kaffeflackar: a trail of brown coffee rings
    s1-parkering: a parking sign without text right at the edge of a cliff
    s1-rostskydd: a revolver in wet orange rust paint, a brush stuck to it
    s1-kon: an orange traffic cone as a hat
    s1-klockan: an old time clock with shoulder straps, like a backpack
    s1-tegel: Vex as a statue of red brick with a happy face, a brick missing`, { key: 'magenta' }),
  sheet('A14', 'Säsongernas affischer', ['stil', 'vex'], 2, 2, `
    Four season posters with Vex as the star, each one a wide complete scene with a calm dark area on the left third where a title will be placed later.`, `
    sasong-1: first day at work: Vex in a far too large yellow helmet and overall stands in line at a time clock, dust in warm light, behind him an endless row of identical lockers
    sasong-2: the night shift: neon light in teal and pink over a wet mine gallery, Vex with bags under his eyes and seven coffee cups, a polite ghost holds his lantern
    sasong-3: winter holiday: Vex as a half melted snowman with a carrot, a piggy bank on skis, snow falls into the shaft, lanterns in the snow
    sasong-4: holiday, application denied: Vex on an air mattress in a pool of glowing acid with sunglasses and a drink with an eye in it, a grey form with a red stamp floats beside him`, { full: true, ratio: '16:9', size: '4K' }),
  sheet('A15', 'Kontrakten', ['saker', 'vex'], 6, 6, `
    Thirty-six small symbols for contracts on a notice board. One clear object each, thick outline, very easy to tell apart when they are tiny.`, `
    ko-stil: a bow tie of slime
    ko-linje9: three ropes in a row
    ko-skor: worn shoe soles
    ko-kvallsdopp: a towel and a puddle
    ko-taklag: a roof beam with a wreath
    ko-halva: two halves of a slime arm in arm
    ko-kemi: a pistol with a heart
    ko-envar: ten cartridges in a row
    ko-pant: a bullet with an arrow in a circle
    ko-svettigt: a glowing gun barrel with sweat
    ko-uppsattning: four matching gems
    ko-stillanatt: a gun in a nightcap
    ko-helren: a shiny soap bubble
    ko-tofflor: two felt slippers
    ko-smyg: a foot on tiptoe
    ko-droppen: one last drop in a bottle
    ko-barnvakt: a spotted egg in a scarf
    ko-vegetarian: a carrot with a halo
    ko-expressen: a whistle and speed lines
    ko-snabbkop: a running shopping bag
    ko-kaffet: a cup of steaming coffee
    ko-schema: a wheel that never stops
    ko-femitolv: a clock with a saw blade as its hand
    ko-genvagar: a hidden door in a brick wall
    ko-alltskamed: a magnet with crumbs of gold
    ko-forbifarten: a chest lid that waves
    ko-regnbage: seven drops in seven colours
    ko-grisjakt: a pig's tail around a corner
    ko-hemtransport: a stretcher with a bow
    ko-ansprakslos: a grey stone on a cushion
    ko-felhall: an arrow that points up out of a hole
    ko-golvet: a floor with a mouth
    ko-tungt: a backpack bigger than its owner
    ko-goran: a yellow helmet with two larva eyes under it
    ko-sallskap: two shadows, one of them not human
    ko-uppner: a lantern that hangs upward`, { ratio: '1:1', key: 'magenta' }),
]);
