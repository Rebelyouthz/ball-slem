"""The last cards, and poses for the old enemies: python3 tools/bildjobb/chatgpt/akt7.py <out.zip>  (from the root). Uses the package maker of act 3."""
import sys
sys.path.insert(0, "tools/bildjobb/chatgpt")
src = open("tools/bildjobb/chatgpt/akt3.py").read()
head, rest = src.split("ORDERS = [", 1)
tail = rest[rest.index("REFS = {"):]
exec(head)
MOTHER = ("mor.jpg", "your own finished picture of Mother, an enormous gentle woman of green slime, with Elva asleep in her hands. Copy her face, her colour, her glow and the girl exactly.")
PARTS = ("delar.jpg", "twelve finished weapon parts from the game. Same materials, thickness of line, light, angle and level of detail.")
RELICS = ("reliker.jpg", "finished relics from the game. Same materials, thickness of line, light and level of detail.")
OLDFOES = ("nya-fiender.jpg", "eight finished enemies from the game, in the same order as the cells below. Copy every one of them exactly: shape, colours, size and outline. Only the pose changes.")
MINERS = ("gruvarbetare.jpg", "your own finished miners. Same way of painting, same proportions, same light, same warm lamps.")
HOME = ("frukosten.jpg", "your own finished picture of the last breakfast. Copy the people exactly.")
CARDS = ("kort.jpg", "your own finished cards. Same size of the motif, same thickness of line, same light and the same sort of humour.")
ORDERS = [
    sheet("KORT2", "Kort till akt 2", "Tolv kort man väljer mellan i dyket.", W, [CARDS, V], 4, 3,
        "Twelve small emblems with one clear idea each, one in every cell. Vex is the green slime ball in the picture that comes along.",
        ["an old green bus that falls off a cliff, seen from the side", "a rubber sole of green slime stuck to a stone wall", "a pair of wet green slime feet that splash", "a heavy iron weight with a sad face falling",
         "a boot that stamps, with a second see-through boot right behind it like an echo", "a head with a trampoline on top", "a bullet that turns round in the air with a boomerang trail", "a small forklift that lifts a surprised stone monster",
         "a green slime ball that coughs up a cloud of sparks", "a green heart with stitches and scars that flexes its muscles", "a cold blue drop of sweat with a stopwatch in it", "two very soft wobbly green knees with a bandage"],
        "Same scale, same light in every cell. Strong silhouettes that work very small."),
    sheet("KORT3", "Kort till akt 3", "De tolv sista korten.", W, [CARDS, V], 4, 3,
        "Twelve small emblems with one clear idea each, one in every cell. Vex is the green slime ball in the picture that comes along.",
        ["a green slime ball that headbutts a stone monster, stars", "a pair of green lungs that glow", "a green slime ball in a party hat who sneaks out through a door, half invisible", "a big church bell with a crack and rings of sound",
         "a green slime ball wearing somebody else's much too big helmet", "two small stone monsters who shout at each other over a fence", "an envelope with a fuse that burns, stuck to a wall", "a green slime ball on fire who smiles politely",
         "a gift box with a boxing glove on a spring", "a price tag with a skull and a big percent sign with no other text", "a small house of green slime under an umbrella", "a tiny green slime baby in a top hat, holding a will"],
        "Same scale, same light in every cell. Strong silhouettes that work very small."),
    sheet("SLAG3", "Gamla fiender, anfall", "De åtta vanligaste fienderna, mitt i anfallet.", W, [OLDFOES], 4, 2,
        "The same eight enemies in the middle of their attack, one in every cell, seen from the side and facing right. Exaggerated, elastic and funny poses.",
        ["the first one charging with its head down", "the second one with its mouth wide open, biting", "the third one jumping, both feet off the ground", "the fourth one stretched out like a spring, spitting", "the fifth one firing with a hard recoil", "the sixth one behind its shield, ramming", "the seventh one rolled up and thrown forwards", "the eighth one lit up with electricity"],
        "Same scale as in the picture that comes along, same light, and the feet on the same height for those who stand."),
    sheet("SLAG4", "Gamla fiender, stryk", "Samma åtta fiender när de får stryk.", W, [OLDFOES], 4, 2,
        "The same eight enemies the moment they are hit or realise that they have lost, one in every cell, seen from the side and facing right. Painfully funny.",
        ["the first one on its back with the legs in the air", "the second one with broken teeth and tears", "the third one squeezed flat, eyes popping", "the fourth one tied in a knot", "the fifth one with the barrel bent back towards its own face", "the sixth one peeping over a shield full of dents", "the seventh one with its thorns blown off, embarrassed", "the eighth one short-circuited, smoking and cross-eyed"],
        "Same scale as in the picture that comes along and same light."),
]
tail = tail.replace('"festen.jpg"', '"mor.jpg": "material/bilder/akt4/MOR1.webp", "frukosten.jpg": "material/bilder/akt5/FRUK1.webp", "delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "kort.jpg": "$CARDS", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 7").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 10 pictures of act 6 (DEL1, RELIK1, SLAG1 and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 10 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT7").replace("90 MB", "25 MB")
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
tail = tail.replace("$FOES", ground([f"{D}{m}.webp" for m in "beetle mimic puff crawler turret mech thorn jelly".split()], "fiender.png", 4)).replace("$CARDS", "material/bilder/akt6/KORT1.webp")
exec(tail)
