"""Super powers, new kinds of slime, the skill tree, recipes, stunts, master trials, the first season and signs: python3 tools/bildjobb/chatgpt/akt9.py <out.zip>  (from the root). Uses the package maker of act 3."""
import sys
sys.path.insert(0, "tools/bildjobb/chatgpt")
src = open("tools/bildjobb/chatgpt/akt3.py").read()
head, rest = src.split("ORDERS = [", 1)
tail = rest[rest.index("REFS = {"):]
exec(head)
MOTHER = ("mor.jpg", "your own finished picture of Mother, an enormous gentle woman of green slime, with Elva asleep in her hands. Copy her face, her colour, her glow and the girl exactly.")
PARTS = ("delar.jpg", "twelve finished weapon parts from the game. Same materials, thickness of line, light, angle and level of detail.")
RELICS = ("reliker.jpg", "finished relics from the game. Same materials, thickness of line, light and level of detail.")
NEWFOES = ("nya-fiender.jpg", "seven finished enemies from the game, in the same order as the first seven cells below. Copy every one of them exactly: shape, colours, size and outline. Only the pose changes.")
MINERS = ("gruvarbetare.jpg", "your own finished miners. Same way of painting, same proportions, same light, same warm lamps.")
HOME = ("frukosten.jpg", "your own finished picture of the last breakfast. Copy the people exactly.")
PARTS2 = ("delar.jpg", "finished objects from the game. Same materials, thickness of line, light and level of detail.")
Z = lambda f: (f, "your own finished background from the same depth of the game. Same way of painting, same colours, same light and same depth. The new one is another place further down.")
ORDERS = [
    sheet("KRAFT1", "Superkrafterna", "En från varje boss.", W, [PARTS2, V], 4, 2,
        "Eight super powers for the green slime hero from the reference picture, one in every cell. Each one is a small explosive scene with the slime ball in the middle of it. The proudest pictures in the whole game: strong light, fast movement and a joke in the face.",
        ['the slime ball as a spinning drill going straight down through stone, overjoyed', 'the slime ball blowing out a wave of ice, everything around him frozen, very cold and very proud', 'the slime ball boiling over the edge of a big pot like a green wave', 'a gigantic anvil falling from above and the slime ball calmly pointing at it', 'five identical slime balls in broken mirror pieces, all doing the same pose', 'the slime ball with an old telephone, two friendly saw blades wagging behind him like dogs', 'an enormous slime ball filling the whole cell with tiny frightened beetles inside the belly', 'a crowd of slime balls of many colours and moods rushing in together'],
        "Same scale, same light in every cell."),
    sheet("ART1", "Nya arter och banor", "Tre nya sorters Vex, och fem banor.", W, [PARTS2, V], 4, 2,
        "Eight pictures, one in every cell. The first three are new kinds of the slime hero from the reference picture: same body, same eyes and same hands, but another material. The other five are small emblems of obstacle courses.",
        ['a slime ball of black magnetic liquid metal with soft spikes, coins stuck to him, grumpy', 'a slime ball of pale blue gas, almost see-through, the edges drifting away, dreamy', 'a slime ball of mother-of-pearl with soft rainbow light inside, very calm and a little sad', 'a small school yard with a wooden ramp and a bell', 'a roof with chimneys and a rope of green slime between them', 'a big freezer box with ice inside and a slippery floor', 'a clockwork of large brass wheels to jump on', 'a lamp that has just gone out with a thin line of smoke and glowing green footprints'],
        "Same scale, same light in every cell."),
    sheet("GREN1", "Skillträdets nya ringar", "Tolv nya noder och sex storgrenar.", W, [PARTS2, V], 6, 3,
        "Eighteen emblems for a skill tree, one in every cell. Bold and simple so that they work very small. The six in the last row are the great branches: larger, richer and framed by a ring of old gold and living roots.",
        ['a slime head hitting the ground with a crack', 'a puddle of green slime as a pillow', "a springboard made of a beetle's head", 'a slime ball hanging still at the top of a jump, a small clock next to him', 'a wet rope of slime dripping acid', 'a free hand holding a pistol while the other holds a rope', 'a bowl of thick green soup', 'a stubborn clenched jaw with one tooth left', 'a bell and its echo', 'a blue bottle being filled from a small skull', 'a loyal customer card with blank stamps', 'a bag of empty bottles with a purple crystal inside', 'GREAT BRANCH: a hole without a bottom', 'GREAT BRANCH: two bare green feet', 'GREAT BRANCH: a slime ball as a monkey hanging in a rope', 'GREAT BRANCH: a masterpiece of chrome and brass machine parts around a green heart', 'GREAT BRANCH: one single golden bullet', 'GREAT BRANCH: a fat purse with teeth that eats coins'],
        "Same scale, same light in every cell."),
    sheet("DEGEL1", "Degelns tolv recept", "Det som kommer ut när man lägger rätt saker i degeln.", W, [PARTS2], 4, 3,
        "Twelve strange things that come out of a magic crucible, one in every cell. Dark humour, each one a small masterpiece.",
        ['an angry stuffed rabbit with one paw missing and very real teeth', 'a gun stock made of a full set of false teeth that bite', 'a tiny funeral orchestra: a drum, a bell and an urn on wheels', 'a snow globe with a frozen pistol inside', 'a golden calf made of coins with a small coin slot', 'a rubber stamp with a wicked face, dripping red ink', 'three old pistols hanging on a string of slime like washing', 'an old office chair with a parachute and two rockets', 'a glass eye in the middle of a brass forehead band', 'an omelette on a hot rifle barrel', 'a boiling metal lunch box with an old shoe in it', 'a small grey lonely lump with two eyes, holding nothing'],
        "Same scale, same light in every cell."),
    sheet("STUNT1", "Femton stunts", "Ett märke för varje stunt.", W, [PARTS2, V], 5, 3,
        "Fifteen embroidered-looking badges in painted enamel and brass, one in every cell, one for each stunt. The slime hero from the reference picture is in most of them. Bold shapes that work small.",
        ['bouncing between two walls like a typewriter', 'spinning inside a washing machine', 'playing tennis with a glowing bullet', 'swinging under one saw and over the next', 'swallowing three different beetles on a sandwich', 'tapping a telegraph key with one foot', 'riding a pillar of steam up to the ceiling', 'three beetles stuck to a wallpapered wall', 'two halves of a slime ball changing places', "a janitor's broom held in the air, never touching the floor", 'bouncing on a large post stamp press', 'jumping out of a mine cart and into it again', 'carrying a beetle in a lunch box in the belly', 'sneaking on tiptoe through the dark with closed eyes', 'landing as a full stop on the head of a huge machine'],
        "Same scale, same light in every cell."),
    sheet("PROV1", "De arton mästarproven", "Ett märke för varje prov.", W, [PARTS2], 6, 3,
        "Eighteen heavy medals of dark steel, old gold and one glowing green detail, one in every cell, one for each master trial. Simple, noble and a little silly.",
        ['a rolling ball on a long track', 'a stair that gets narrower', 'thirty hanging bottles', 'an audience of beetles in rows', 'a carton of eggs', 'a revolving door', 'a hole with a rope over it', 'a tumble dryer', 'a cracked floor with a neighbour looking up', 'a tall chimney', 'a tennis racket with a glowing ball', 'a puddle under a door', 'a whirlwind of beetles', 'a buffet with seven covered plates', 'a sleeping bat upside down', 'two doors far apart', 'a flying letter', "a conductor's baton"],
        "Same scale, same light in every cell."),
    sheet("SASONG1", "Första säsongen", "Belöningar på säsongskortet.", W, [PARTS2, V], 4, 4,
        "Sixteen rewards from a very boring workplace, one in every cell. Beautifully painted nonsense.",
        ['a yellow safety helmet that is far too big', 'a neatly folded worn overall', "a forklift driver's licence as a small brass forklift with a warning lamp", 'a parking sign without letters on a pole with a small green puddle in front', 'a time clock with straps so that it can be worn on the back', 'the slime hero from the reference picture made entirely of red bricks, standing very straight', 'a traffic cone worn as a hat', 'a false moustache on a small pillow', 'a roll of yellow and black warning tape', 'a cup of cold coffee with a ring under it', 'a chalk outline of a slime ball on a stone', 'a can of rust paint with a brush', 'a tool box with one single spoon in it', 'a letter box with an angry eye inside', 'an alarm clock that has given up', 'a wrapped gift with a calendar page as paper'],
        "Same scale, same light in every cell."),
    sheet("SKYLT1", "Skyltar och skämt på väggarna", "Sexton skyltar utan ord.", W, [PARTS2], 4, 4,
        "Sixteen old enamel warning signs for the walls of the mine, one in every cell, rusty, with chipped corners and two screws. Only pictures, no letters at all. The slime in the signs is a simple black shape. Very dry humour.",
        ['falling slime crossed out, with one happy falling slime behind it', 'a hand near a saw, the hand has three fingers left', 'a slime being flattened, with a tidy frame around it', 'a skull with a safety helmet and a thumbs up', 'no feeding of the floor, the floor has teeth', 'an arrow down, and another arrow down', 'a stick man running away from his own hat', 'a toilet with a tentacle', 'a coffee cup with lightning', 'a beetle in a tie', 'two slimes sharing one umbrella under falling rocks', 'a clock without hands', 'a fire extinguisher that is on fire', 'a ladder that leads into a wall', 'a mother holding a very small lamp', 'an exit door painted on solid rock'],
        "Same scale, same light in every cell."),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zcity.jpg": "ZONE:city", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 9").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 15 pictures of act 8 (MINE2, SLAG5, PRYL1 and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 15 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT9").replace("90 MB", "25 MB")
# On a plain ground, so that they are easy to see.
import os, tempfile
tmp = tempfile.mkdtemp()
def ground(files, out, cols):
    pics = [Image.open(f).convert("RGBA") for f in files]
    if len(pics) > 1: pics = [p.resize((500, round(p.height * 500 / p.width))) for p in pics]
    w = max(p.width for p in pics); h = max(p.height for p in pics); o = Image.new("RGBA", (w * cols, h * -(-len(pics) // cols)), (60, 66, 82, 255))
    for i, p in enumerate(pics): o.alpha_composite(p, (i % cols * w + (w - p.width) // 2, i // cols * h + (h - p.height) // 2))
    o.convert("RGB").save(f"{tmp}/{out}"); return f"{tmp}/{out}"
I, D = "src/assets/art/items/", "src/assets/art/world/en_"
MODS = "long flare cool fire acid shard kick steady feed hic wrap teeth".split()
tail = tail.replace("$PARTS", ground([f"{I}mod_{m}.webp" for m in MODS], "delar.png", 4)).replace("$RELICS", ground([f"{I}rel_{m}.webp" for m in "goldtooth hourglass bioheart shockboot venomtip omegarelic".split()], "reliker.png", 3))
tail = tail.replace("$FOES", ground([f"{D}{m}.webp" for m in "bat spider drone leech prism spore gripen".split()], "fiender.png", 4))
import glob
for z in "mine glow frost acid city magma crystal core".split(): tail = tail.replace(f"ZONE:{z}", [f for f in glob.glob("src/assets/art/**/zone-*.webp", recursive=True) if f.endswith(f"/zone-{z}.webp")][0])
exec(tail)
