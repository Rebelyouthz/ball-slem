import { batch, scene, sheet, strip } from '../mall.mjs';

export default batch(2, 'borjan', 'Början: Rasbranten, Randen och skolan', 'Allt som behövs för de första 45 minuterna: Ettans miner och kroppsdelar, byggarna, raset, ruinerna och skolan.', [
  sheet('B01', 'Ettans miner', ['ettan', 'miner'], 4, 4, `
    Sixteen expressions of One for the talking portrait. Head and upper body, always the same size, the same place in the cell and turned a little to the left. He is a retired hero who brags, coaches and falls apart at the seams.`, `
    ettan-lugn: calm and proud, mouth closed, chin up
    ettan-prat1: talking, mouth half open, one finger raised
    ettan-prat2: talking loudly, mouth wide open, arm swung out like a coach
    ettan-tanker: thinking, looking up, scratching a stitch
    ettan-varm: a warm, real little smile, the good eye soft
    ettan-skratt: laughing so hard that a stitch pops open at the shoulder
    ettan-kaxig: unbearably smug, eyebrow high, arms crossed
    ettan-kaxig-prat: bragging, hand on his chest, talking
    ettan-ledsen: sad, looking down at his own hands
    ettan-ledsen-prat: speaking quietly about something he would rather not talk about
    ettan-radd: frightened, trying to look as if he were not, sweating
    ettan-skrik: crying out in pain, holding on to his own arm that has come loose
    ettan-arg: angry, lips pressed together, blowing into nothing with the whistle beside his mouth
    ettan-vissla: blowing the whistle with full cheeks, spit flying
    ettan-chock: astonished, the good eye has popped out and hangs on its thread
    ettan-blek: nearly transparent and very tired, a soft smile, about to fade away`, { key: 'magenta', same: 'Same head size, same angle and same light in every cell.' }),
  sheet('B02', 'Elvas miner', ['nova', 'miner'], 4, 4, `
    Sixteen expressions of Elva for the talking portrait: an eight year old girl with brown curly hair, freckles and a rust red knitted sweater. Head and shoulders, always the same size and the same place in the cell, turned a little to the left. She has slept for nine years and is curious, stubborn and completely unafraid.`, `
    elva-lugn: calm, mouth closed, wide awake
    elva-prat1: talking, mouth half open
    elva-prat2: talking eagerly, mouth wide open, one hand raised
    elva-tanker: thinking, finger on her lip
    elva-varm: a big warm smile with a gap between the teeth
    elva-skratt: laughing out loud, eyes closed
    elva-finurlig: sly, she knows something the grown-ups do not
    elva-finurlig-prat: whispering a secret behind her hand
    elva-ledsen: sad, shining eyes
    elva-ledsen-prat: asking something in a small voice
    elva-osaker: uncertain, biting her lip
    elva-ropar: calling out to somebody far away with both hands around her mouth
    elva-arg: cross, arms folded, eyebrows together
    elva-raknar: counting seriously on her fingers
    elva-forvanad: astonished, eyebrows high, mouth a small round o
    elva-somnig: yawning, hair on end, one eye still closed`, { key: 'magenta', same: 'Same head size, same angle and same light in every cell.' }),
  sheet('B03', 'Gripens miner', ['maskiner'], 4, 2, `
    Eight states of Gripper, the small yellow and black claw drone with one red eye, seen from the front. A child once drew a crooked smiling mouth on his front with white chalk, and the mouth never changes, whatever he feels. The feelings are in the eye, the claws and the angle of the body.`, `
    gripen-lugn: hovering calmly, eye half open
    gripen-prat: talking, sparks from one antenna, eye bright
    gripen-stjal: sneaking away with a gold coin hidden behind his back
    gripen-arg: angry, both claws snapping, eye narrow and burning red
    gripen-radd: frightened, claws in front of the eye, one screw falling out
    gripen-tom: battery empty, hanging crooked, eye nearly out
    gripen-stolt: proud, holding up something he has fetched
    gripen-semester: on holiday, in a tiny straw hat, with a drink held by a claw, wants to be left alone`, { key: 'magenta' }),
  sheet('B04', 'Klick, Kladd och Klet', ['vex', 'hus'], 4, 4, `
    Three tiny builders made of the hero's own spilled slime, each only as big as a mitten, in dented yellow hard hats that are too large for them. Seen from the side, always the same height. Blob is round and strong and always sure of himself. Smudge is flat and sleepy and always a little late. Goo is thin, polite and always ends up under something.`, `
    klick-gar: Blob walking with a plank on his shoulder, twice as long as himself
    klick-hamrar: Blob hammering, tongue out, the hammer high above his head
    klick-pekar: Blob pointing and giving orders to nobody
    klick-nojd: Blob with his hands on his sides, very pleased with a crooked result
    kladd-gar: Smudge dragging a rope behind him, half asleep
    kladd-svetsar: Smudge welding with the mask on backward, sparks
    kladd-vinkar: Smudge giving signals to a crane with two flags, both in the wrong direction
    kladd-kaffe: Smudge drinking coffee in the middle of everything
    klet-gar: Goo carrying a single nail with both hands, very carefully
    klet-star: Goo standing in wet concrete up to his waist, worried, hand raised to ask a question
    klet-vagg: Goo as part of a wall: flat as a poster between two boards, only the eyes move
    klet-platt: Goo flat on the ground, the hat still on top
    klet-upp: Goo popping up again with a sound, hat in the air
    klet-tumme: Goo holding his thumb in a leaking pipe, swelling up with water
    alla-bugar: all three standing on each other's heads and taking a bow
    alla-somnar: all three asleep in one hard hat`, { key: 'magenta', same: 'Same drawing size and same foot line in every cell.' }),
  sheet('B05', 'Ettans kroppsdelar', ['ettan', 'saker'], 5, 4, `
    The lost body parts of One, each one a small treasure that remembers a movement. They are made of pale glossy mint green jelly with a black stitched seam where they came off, and each one holds itself as if it still had a job to do. A tiny warm light glows in the middle of every part.`, `
    del-fot: a foot that stands on tiptoe, ready to jump
    del-hand: a hand that still holds a yellow revolver, finger on the trigger
    del-panna: a forehead with two bossy eyebrows
    del-knan: a pair of knees, bent and ready
    del-vad: a calf muscle, absurdly strong
    del-arm: an arm hanging from an iron hook by its own hand
    del-innerora: the inner ear, a jelly snail shell with a small ball rolling inside
    del-rumpa: a backside, heavy and dignified
    del-halar: two heels, worn down
    del-oga: an eye that follows you, with its string neatly coiled
    del-ryggrad: a spine made of jelly beads, with a paper tag because it never existed
    del-mage: a stomach with a dance move
    del-mun: a mouth, still talking
    del-handflator: two palms, sticky, with small suction marks
    del-brostben: a breastbone, cracked down the middle like a wishbone
    del-hinna: a thin skin of jelly spread out like a small sail
    del-hjarta: a heart, darker emerald than the rest, beating, without any seam at all
    del-visselpipa: his brass whistle on a cord, dented
    del-bandage: his bandage, rolled up, with an eye drawn on it with ink
    del-medalj: a medal he has cut out of a tin can and given to himself`, { ratio: '5:4', key: 'magenta' }),
  sheet('B06', 'Ettan visar övningarna', ['ettan'], 4, 4, `
    One as a gym teacher, whole body from the side, showing one exercise in each cell. He is half transparent like a memory. Every pose is an exaggerated key pose with a strong line of action, so that one understands the movement from the silhouette alone.`, `
    ovning-rulla: rolled up into a ball, rolling to the right, one foot still sticking out
    ovning-hopp: at the top of a jump, arms up, feet together
    ovning-skott: shooting straight down with a revolver and being lifted by the kick
    ovning-studs: bouncing off the head of a stuffed training dummy
    ovning-landning: landing in a deep, soft knee bend, the whole body flattened, arms out
    ovning-dash: shooting forward like an arrow, body stretched, cheeks blown back
    ovning-rep: swinging on a slime rope, body in a long arc
    ovning-volt: upside down in the middle of a somersault, counting on his fingers
    ovning-markslag: dropping like a stone, backside first, very determined
    ovning-vaggspark: kicking off from a wall, one foot against it
    ovning-parering: holding up a small round shield of slime, a ball bouncing off it
    ovning-pol: a puddle on the floor with two eyes, a bandage and a whistle
    ovning-virvel: spinning with both arms out, the whistle flying around him
    ovning-tak: hanging from the ceiling by his palms, upside down, reading a note
    ovning-segel: gliding with his skin spread out like a flying squirrel
    ovning-klyv: split into two halves that look at each other in surprise`, { key: 'magenta' }),
  strip('B07', 'Rasbranten, bakgrund', ['stil', 'burken'], `
    Panorama of a huge landslide in the upper mine, for a level that is played from left to right. Half a village has fallen down here and stuck between the rocks: a house on its side with one window still lit, a kitchen table with plates, a lamp post, broken rails, bent beams, cables, a bathtub in a tree of roots. Pale daylight falls through cracks far above, green light seeps up from below, dust hangs in the beams.`),
  sheet('B08', 'Rasbranten, saker', ['saker', 'burken'], 4, 4, `
    Things that lie in the landslide, for a level seen straight from the side.`, `
    ras-hylla: a crooked pantry shelf with jam jars, one empty place in the row
    ras-skarvor: a smashed jam jar, shards in a half circle, a red berry in the middle
    ras-radio: a dented emergency radio with a glowing dial and a long antenna, shaking from somebody's voice
    ras-krypare: a broken guard crawler on its back, legs in the air, one lamp still blinking
    ras-vagn: a crushed mine cart with a flower growing in it
    ras-stege: a ladder with two rungs missing
    ras-hiss: a small iron lift cage with a lamp, door open, moving although nobody has pressed anything
    ras-ror: an old pneumatic post pipe that sticks out of the rock, its brass flap open, a letter halfway out
    ras-lada: a dented tin lunch box with a padlock much too large for it
    ras-dorr: a front door standing upright all alone with its door mat
    ras-sag: a rusty circular saw stuck in a beam, still turning a little
    ras-lykta: a miner's lantern hanging on a bent nail
    ras-stol: a small child's chair on top of a rock, unharmed
    ras-stovlar: a pair of very small rubber boots, placed neatly side by side
    ras-tavla: a framed picture hanging perfectly straight on a rock wall, the glass cracked
    ras-gunga: a swing made of a board and two ropes above a drop`, { key: 'magenta' }),
  sheet('B09', 'Randen i ruiner', ['hus'], 4, 2, `
    The eight plots of the village after the disaster, before anything has been rebuilt. Seen straight from the side on the same stone bases as in the reference, all bases equally wide and on the same foot line. Every ruin tells which house once stood there.`, `
    ruin-genelab: rubble with cracked glass tubes, one still bubbling green
    ruin-klinik: white cracked tiles, an operating lamp that blinks, a bucket with a hand in it that waves
    ruin-smedja: a collapsed chimney, a cold hearth, an anvil without a scratch
    ruin-kapslar: three broken glass capsules like giant eggshells
    ruin-mast: a radio mast bent like a question mark
    ruin-raffinaderi: a cracked cauldron, coins melted together into a puddle
    ruin-valv: a round vault door lying flat on the ground, nothing behind it
    ruin-brunn: the village square: a dry fountain, a broken bench, a string of dead lanterns`, { key: 'magenta' }),
  sheet('B10', 'Skolhuset utifrån', ['hus', 'trappan'], 2, 2, `
    The village school seen straight from the side on a stone base, in four stages, always the same building from the same angle and on the same foot line: a crooked black timber house with a small bell tower, tall windows and three steps.`, `
    skola-0: closed for nine years: boards nailed over the door, dark windows, weeds, the bell hanging crooked
    skola-1: opened: the boards are gone, one window is lit, the door stands ajar
    skola-2: alive: all windows lit, climbing ropes and rings hang out in the yard, the bell polished, a skeleton of a kite on the roof
    skola-3: splendid: brass details, a weather vane shaped like a jumping slime, coloured window panes, lanterns, an obstacle course around the house`, { key: 'magenta' }),
  scene('B11', 'Gympasalen, tom', ['stil', 'salen'], `
    The same old school gym hall, seen straight from the side like a stage, completely empty of people and equipment, as the background for exercises. A long polished wooden floor with worn coloured lines runs from edge to edge in the lower quarter and mirrors the light. Behind it a long wall with wall bars, tall windows with moonlight and mountains outside, a round clock that has stopped, a scoreboard without digits. Warm light from lanterns on the right side. The middle of the picture is calm and open, because the lessons take place there.`, { check: ['inga figurer i bilden'] }),
  sheet('B12', 'Gympasalens redskap', ['salen', 'saker'], 4, 4, `
    Gym equipment from an old village school, seen straight from the side, worn, repaired many times and a little dangerous.`, `
    gym-plint: a vaulting box in five wooden parts with a leather top
    gym-bock: a leather vaulting horse with sad stitched eyes somebody has drawn
    gym-satsbrada: a wooden springboard with a coil spring that is far too large
    gym-matta: a thick crash mat with the print of a body in it
    gym-ringar: two rings on ropes
    gym-lina: a climbing rope with a big knot at the end
    gym-bom: a balance beam on two legs, sawn halfway through
    gym-studsmatta: a small round trampoline, patched
    gym-docka: a stuffed training dummy that looks like a machine with one red button eye
    gym-boll: a heavy leather medicine ball
    gym-kon: a dented cone
    gym-ribbstol: a loose section of wall bars
    gym-galler: an iron gate on wheels that opens and closes
    gym-krok: an iron hook in a wooden beam, for ropes
    gym-klocka: a big round clock without digits, one hand missing
    gym-tavla: a green chalkboard on wheels, wiped clean, with chalk dust`, { key: 'magenta' }),
  scene('B13', 'Kapprummet', ['stil', 'trappan'], `
    The cloakroom of the abandoned school, seen straight on. A long row of small hooks at a child's height; almost all of them have fallen off and left pale marks on the wall. One single hook is left, and on it hangs one small red jacket. Under it stands a pair of small rubber boots. Dust, a sunbeam through a dirty window, a faded child's drawing of a drone with a smile, a paper name tag above the hook that has been turned to face the wall. On the bench opposite sits the green jelly creature Vex, very small in the picture, with his hands in his lap, and does not touch anything.`, { check: ['en enda krok, en röd jacka'], tall: 'The jacket on its hook is in the upper half, and Vex sits small at the bottom.' }),
  sheet('B14', 'Rörposten från Personalavdelningen', ['saker'], 4, 3, `
    Human Resources has not had any staff for nine years, but the letters keep coming through the pneumatic post. Brass, bureaucracy and bad moods.`, `
    ror-stilla: the end of a brass post pipe in a wall, flap closed, a small lamp
    ror-skakar: the same pipe swelling and shaking, bolts jumping
    ror-spottar: the same pipe spitting out a letter with great force
    ror-stopp: the same pipe with far too many letters stuck in its mouth
    brev-stangt: a grey official envelope with a heavy red wax seal shaped like a cogwheel
    brev-oppet: the same envelope open, a long folded form unrolling out of it
    brev-brattom: an envelope that is on fire at one corner and does not mind
    brev-svart: a thin black envelope with a silver edge
    blankett-hog: a stack of forms, as tall as a chair, tied with string
    stampel-ratt: a wooden rubber stamp with a green ink pad
    stampel-fel: a wooden rubber stamp with a red ink pad, worn from use
    penna: a cheap ballpoint pen on a small velvet cushion, like a precious gift`, { key: 'magenta' }),
  sheet('B15', 'Menybilder', ['saker', 'medaljer'], 3, 3, `
    Nine large painted symbols for the menus of the game. Each one is one clear object with one small joke in it.`, `
    meny-skolan: a small school bell with a slime hand as its clapper, a pair of climbing rings behind it
    meny-vexikon: a thick, sticky book with a clasp, one eye on the cover, page markers made of tongue
    meny-dodsalbum: a photo album with black paper and gold corners, a green splash that runs out between the pages
    meny-brev: a brass post capsule with a letter in it and a small red flag
    meny-stampel: an old time clock with a round mouth where the card should go
    meny-avtal: an endless contract rolled up on two sticks, a thumbprint of slime at the bottom
    meny-drom: a pillow of green gel with a small glowing moon asleep on it
    meny-lampor: a miner's lantern with a tiny sleeping person as its flame
    meny-friskvard: a small arcade machine made of mine timber with one big lever`, { key: 'magenta' }),
]);
