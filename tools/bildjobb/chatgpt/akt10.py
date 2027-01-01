"""Backgrounds for the deepest places and the six bosses, and more things left behind: python3 tools/bildjobb/chatgpt/akt10.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
PARTS2 = ("delar.jpg", "finished objects from the game. Same materials, thickness of line, light and level of detail.")
SCRAP = ("skrap.jpg", "your own sixteen finished pieces of scrap from the last order. The new ones stand next to them, so: same scale, same light and same humour, but other things.")
Z = lambda f: (f, "your own finished background from the game. Same way of painting, same colours, same light and same depth. The new one is another place.")
SAME = lambda f: (f, "THE PICTURE TO WORK ON. It is an old background from the game that is too soft. Keep the composition, the colours, the light and every object where it is. This is a restoration, not a new idea.")
ORDERS = [
    room("ROT2", "Rotvalvet, längre ner", "En ny bakgrund.", [Z("zroot.jpg")],
        "Deep inside a mine, seen straight from the side: a vault of giant living roots with small lamps grown into them, old doors swallowed by wood, a cradle hanging very far away. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("HJARTA2", "Hjärtat, längre ner", "En ny bakgrund.", [Z("zheart.jpg")],
        "Deep inside a mine, seen straight from the side: the inside of something enormous and kind: red and gold warm walls that seem to breathe, veins like pipes, small windows with light behind. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("VALV2", "Det sista valvet", "En ny bakgrund.", [Z("zvault.jpg")],
        "Deep inside a mine, seen straight from the side: an underground treasury where everything lost in the mine has been sorted on shelves by somebody lonely. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("BRUNN2", "Brunnen, botten", "En ny bakgrund.", [Z("zwell.jpg")],
        "Deep inside a mine, seen straight from the side: the bottom of a very deep well, stars of moisture on the walls, an old bucket the size of a house, silence. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA1", "Borrväktarens hall", "En ny bakgrund.", [Z("zmine.jpg")],
        "Deep inside a mine, seen straight from the side: the hall of a giant drilling machine: a round drilled cave with spiral marks in the rock, broken drill heads as big as houses, rails that end in the wall. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA2", "Kryomatriarkens sal", "En ny bakgrund.", [Z("zfrost.jpg")],
        "Deep inside a mine, seen straight from the side: a throne room of ice with frozen waves, chandeliers of icicles, frozen miners' lamps glowing blue inside the ice. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA3", "Alkemistkolossens kök", "En ny bakgrund.", [Z("zacid.jpg")],
        "Deep inside a mine, seen straight from the side: a monstrous laboratory kitchen: pots as big as houses, hanging ladles, green steam, glass pipes that spiral along the walls. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA4", "Vulkansmedens verkstad", "En ny bakgrund.", [Z("zmagma.jpg")],
        "Deep inside a mine, seen straight from the side: the greatest forge in the world: an anvil like a hill, rivers of iron, hanging swords and tools for a giant. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA5", "Prismaserafens kapell", "En ny bakgrund.", [Z("zcrystal.jpg")],
        "Deep inside a mine, seen straight from the side: a chapel of mirrors and crystal wings, light split into every colour, broken stained glass floating in the air. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    room("ARENA6", "Overseers kontrollrum", "En ny bakgrund.", [Z("zcore.jpg")],
        "Deep inside a mine, seen straight from the side: the control room of a machine that watches everybody: hundreds of dark round lenses, red cables, an empty office chair far too small for the room. The middle is calm and dark so that the game can be seen in front of it, and the interesting things are along both sides."),
    sheet("PRYL2", "Skräp från djupen", "Två saker från varje djup.", W, [SCRAP], 4, 4,
        "Sixteen more things that somebody left behind deep in the mine, one in every cell, seen from the side. Black humour in the details, no lettering.",
        ['a mushroom with a door and a tiny lamp', 'a snail that carries a suitcase', 'a frozen chicken wearing a scarf', 'a sledge with an ice block, somebody waves inside it', 'a barrel that has eaten its own lid', 'a rubber boot full of green slime with bubbles', 'a street lamp bent like a question mark', 'a shop window doll head with a top hat', 'a glowing horseshoe on a small anvil', 'a teapot that has melted over a stone', 'a crystal ball with a crack and a plaster', 'a music box with a crystal dancer without a head', 'an overturned office plant with cables for roots', 'a paper shredder that has bitten a tie', 'a cradle made of roots', 'a nest with three small lamps instead of eggs'],
        "Same scale, same light in every cell. The things stand on the lower edge of the cell."),
    sheet("PRYL3", "Mer skräp", "Sexton saker till.", W, [SCRAP], 4, 4,
        "Sixteen more things that somebody left behind deep in the mine, one in every cell, seen from the side. Black humour in the details, no lettering.",
        ['an umbrella stand with bones in it', 'a piano with three keys left', 'a school desk with a carved heart', "a stuffed bear in a miner's helmet", 'a scale with a feather heavier than a stone', 'a fish tank with a skeleton fish that looks happy', 'a rocking chair that rocks by itself', 'a coat rack with one coat that has feet', 'a broken vending machine with one can stuck', 'a cannon full of flowers', 'a grandfather clock with a small mouse skeleton family', 'a letter box overflowing with old letters', 'a chess table, one side is all beetles', 'a sewing machine that has sewn itself to the table', 'a pile of plates, the top one is licked clean', 'a trophy for second place, much too big'],
        "Same scale, same light in every cell. The things stand on the lower edge of the cell."),
    room("MINEHD", "Gruvmynningen, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zmine.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("GLOWHD", "Lyseskogen, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zglow.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("FROSTHD", "Frostvalven, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zfrost.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("ACIDHD", "Syrasumpen, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zacid.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("CITYHD", "Sjunkna staden, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zcity.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("MAGMAHD", "Magmasmedjan, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zmagma.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("CRYSTALHD", "Kristallgrottan, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zcrystal.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
    room("COREHD", "Kärnan, skarpare", "Samma bild, målad en gång till i högre kvalitet.", [SAME("zcore.jpg")],
        "The same place as in image 1, painted once more in much higher quality: sharp clean edges, real materials, rust, wet stone and wood grain that can be seen up close, richer light from the lanterns, deeper shadows, and three or four new small funny details along the sides. Nothing important in the middle."),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "skrap.jpg": "material/bilder/akt8/PRYL1.webp", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zcity.jpg": "ZONE:city", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "zroot.jpg": "ZONE:root", "zheart.jpg": "ZONE:heart", "zvault.jpg": "ZONE:vault", "zwell.jpg": "ZONE:well", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 10").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 8 pictures of act 9 (KRAFT1, SKYLT1 and so on) or the 15 of act 8, and not the ones before them").replace("Your last 26 pictures", "Your last 8 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT10").replace("90 MB", "25 MB")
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
for z in "mine glow city frost acid magma crystal core root heart vault well".split(): tail = tail.replace(f"ZONE:{z}", [f for f in glob.glob("src/assets/art/**/zone-*.webp", recursive=True) if f.endswith(f"/zone-{z}.webp")][0])
import zipfile, shutil
exec(tail)
# The big ones are worked on twice and saved as large as possible.
HD = """

## The big pictures: work on them twice

This is for every picture in the list that says "one whole picture".

1. Paint it as the prompt says.
2. Look at it at full size. Then work on it once more: sharpen every edge, give every surface its material, clean up anything soft, smeared or crooked, and make the light richer. Do not change the composition.
3. Upscale the result with a high quality method and save it as large as you can: **3072x2048 is best**, 1536x1024 is the least. Say in one line which size each one got.

The sheets with a grid stay at 1536x1024.
"""
out = sys.argv[1]
with zipfile.ZipFile(out) as a, zipfile.ZipFile(out + ".ny", "w", zipfile.ZIP_DEFLATED) as b:
    for n in a.namelist():
        d = a.read(n)
        b.writestr(n, d.decode() + HD if n == "START-HERE.md" else d)
shutil.move(out + ".ny", out)

