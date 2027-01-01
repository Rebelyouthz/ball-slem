"""A second painting for every depth, poses for the last enemies, dreams, traits and scrap: python3 tools/bildjobb/chatgpt/akt8.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
    room("MINE2", "Gruvmynningen, längre ner", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zmine.jpg")],
        "Deep inside a mine, seen straight from the side: an old mine shaft near the surface: timber props, rails that stop in the air, a broken lift, hanging tools, a coffee pot still warm on a ledge. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("GLOW2", "Svampskogen", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zglow.jpg")],
        "Deep inside a mine, seen straight from the side: a cave full of giant glowing mushrooms and hanging roots, spores in the air, a rotten bridge, a snail as big as a cart far away. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("FROST2", "Fryshuset", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zfrost.jpg")],
        "Deep inside a mine, seen straight from the side: a frozen meat store inside the mountain: hooks on chains, blue ice, frozen machines, a door of ice with something asleep behind it. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ACID2", "Syrabadet", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zacid.jpg")],
        "Deep inside a mine, seen straight from the side: a flooded chemical works: huge leaking vats, green glowing falls, pipes everywhere, bubbles, a row of glass jars with odd things in them. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("CITY2", "Sjunkna gatan", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zcity.jpg")],
        "Deep inside a mine, seen straight from the side: a sunken street deep in the rock: crooked houses, street lamps under water light, a tram on its side, laundry still on the line. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("MAGMA2", "Ässjan", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zmagma.jpg")],
        "Deep inside a mine, seen straight from the side: an underground foundry: rivers of molten metal, giant hammers, chains, sparks, a half finished iron giant. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("CRYSTAL2", "Kristallsalen", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zcrystal.jpg")],
        "Deep inside a mine, seen straight from the side: a cathedral of purple and blue crystals, light broken into colours, an organ made of crystal pipes, floating splinters. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("CORE2", "Kontoret", "En andra bakgrund till samma djup, så att det händer något på vägen ner.", [Z("zcore.jpg")],
        "Deep inside a mine, seen straight from the side: the heart of a machine that is also an office: endless red-lit filing cabinets, cables, one enormous dark lens far away, papers falling like snow. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    sheet("SLAG5", "Sista fienderna, anfall", "Mitt i anfallet.", W, [NEWFOES], 4, 2,
        "The same seven enemies in the middle of their attack, one in every cell, seen from the side and facing right, and in the last cell a crown. Exaggerated, elastic and funny poses. Whole figure.",
        ['the bat diving with its claws out and the mouth wide open', 'the spider leaping with all the legs spread', 'the saw drone charging with the blade spinning and sparks', 'the leech stretched out, sucking, all teeth', 'the prism firing a beam of light, split into colours', 'the spore balloon blown up to bursting, cheeks full', 'the claw drone grabbing with its claw wide open', 'a small dented crown of scrap metal with a red jewel, floating, for enemies who think they are better than the others'],
        "Same scale as in the picture that comes along and same light."),
    sheet("SLAG6", "Sista fienderna, stryk", "När de får stryk.", W, [NEWFOES], 4, 2,
        "The same seven enemies the moment they are hit or realise that they have lost, one in every cell, seen from the side and facing right, and in the last cell a broken crown. Painfully funny.",
        ['the bat crumpled like an umbrella turned inside out', 'the spider with its legs tangled in a bow', 'the saw drone with the blade bent, smoke and one spring hanging out', 'the leech tied in a knot, dizzy', 'the prism cracked, with a plaster over the crack', 'the spore balloon shrivelled and leaking air', 'the claw drone dangling by a cable with its lamp eye rolled up', 'the same crown of scrap broken in two'],
        "Same scale as in the picture that comes along and same light."),
    sheet("PRYL1", "Skräp på väg ner", "Saker som står och hänger i schaktet.", W, [PARTS2], 4, 4,
        "Sixteen things that somebody left behind in the mine a hundred years ago, one in every cell, seen from the side. Black humour in the details, no lettering.",
        ['a row of dented lockers, one door open with a skeleton hand waving', 'a coffee machine with cobwebs and steam', 'a notice board with blank yellowed papers and a knife in it', 'a wheelbarrow full of helmets', 'a rusty safe that has been opened with teeth', 'a dead plant in a pot with a small gravestone', 'a bathtub with rubber duck and green slime', 'a pile of old boots, one of them has eyes', 'a broken lift cage', 'a wooden bench with two ghosts of dust sitting politely apart', 'a birdcage with a tiny skeleton canary in a party hat', 'an accordion that has been stepped on', 'a stack of mine cart wheels', 'a first aid box with a chain and three padlocks', 'a fire bucket full of candles', 'a mannequin made of sacks in a safety vest'],
        "Same scale, same light in every cell. The things stand on the lower edge of the cell."),
    sheet("DROM2", "Mors drömmar", "Tolv drömmar, en för varje vecka.", W, [PARTS2, V], 4, 3,
        "Twelve small emblems of dreams, one in every cell, each inside a soft bubble of green slime. Strange, funny and a little sad.",
        ['a small village that hangs upside down, with the washing hanging straight up', 'a saw blade made of a pillow', 'an enormous beetle foot next to a tiny green slime ball', 'a rope tied in many fine knots, with nothing below it', 'a loudspeaker with a plaster over its mouth, all grey, and one green drop', "a caterpillar in a yellow miner's helmet, very serious", 'a small village at dusk, every house whole, a clock above it', 'a fish made of light in a bubble', 'a broken vase that puts itself together again', 'a shopkeeper made of sacks who cries into a handkerchief next to a sign without text', 'a green slime ball drifting among stars, holding a pistol', 'a slice of toast with a skating green slime ball on the butter'],
        "Same scale, same light in every cell."),
    sheet("EGEN1", "Egenskaper 1", "Blixt, magma och syra.", W, [PARTS2], 6, 3,
        "Eighteen very simple emblems for weapon traits, one in every cell. Row 1 is made of blue lightning, row 2 of orange magma and row 3 of green acid. Bold shapes that work very small.",
        ['a spark ball', 'a chain of lightning', 'an open eye of lightning', 'a full battery', 'two plugs joined', 'a trembling hand', 'a hot thermometer', 'a smoke trail', 'a small explosion', 'a glowing lamp of lava', 'a flame under water', 'a toasted slice of bread on fire', 'a hungry mouth of acid', 'a slippery puddle', 'a dissolved shield', 'a bubbling yeast dough', 'two drops that infect each other', 'a sticky hand'],
        "Same scale, same light in every cell."),
    sheet("EGEN2", "Egenskaper 2", "Krono, kinetik och kristall.", W, [PARTS2], 6, 3,
        "Eighteen very simple emblems for weapon traits, one in every cell. Row 1 is made of golden clockwork, row 2 of turquoise wind and springs and row 3 of pink crystal. Bold shapes that work very small.",
        ['an hourglass that waits', 'an echo of a clock hand', 'a clock running backwards', 'a slow snail with a clock as shell', 'a borrowed pocket watch on a string', 'a sleepy alarm clock', 'a flexed arm of wind', 'a falling anvil', 'a rolling wheel', 'a bouncing spring', 'a curious magnifying glass', 'a banana skin', 'a greedy hand of crystal', 'a glittering eye', 'a splinter with a sharp edge', 'an empty crystal bottle', 'a mirror with two reflections', 'a price tag of crystal'],
        "Same scale, same light in every cell."),
    sheet("MYT1", "De elva mytiska", "De elva finaste sakerna i hela spelet, och ett altare.", W, [PARTS2, V], 4, 3,
        "Eleven mythical things, one in every cell, and in the last cell an altar for them. The finest objects in the whole game: black oil and gold with red light inside, and still a little silly.",
        ['a slingshot of gold and slime', 'a crown of rubber boots', 'a heart with a door in it', 'a bell that rings by itself', 'an umbrella of saw blades', 'a spoon for giants', 'a pair of wings made of mine cart plates', 'a lamp with a small sun in it', 'a tooth of obsidian on a chain', 'a drill that is a unicorn horn', 'an old fine teddy bear with one eye of ruby', 'an altar of dark stone with eleven empty places'],
        "Same scale, same light in every cell."),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zcity.jpg": "ZONE:city", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 8").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 4 pictures of act 7 (KORT2, KORT3, SLAG3 and SLAG4), and not the ones before them").replace("Your last 26 pictures", "Your last 14 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT8").replace("90 MB", "25 MB")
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
