"""Houses, machines, platforms and the eight old enemies, painted again in the same shapes: python3 tools/bildjobb/chatgpt/akt12.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
COVER = ("omslag.jpg", "a finished cover of the game. Same way of painting, same light, same thick outlines and same energy.")
BOSSES = ("bossar.jpg", "the six bosses of the game, exactly as they look: a drilling machine, an ice queen, a frog-shaped alchemist giant with a glass belly, a volcano smith, a crystal angel and a machine with one eye. Copy them.")
VEX = ("vex.jpg", "the hero Vex, a ball of green slime. Copy the body, the eyes, the mouth and the hands exactly.")
def scene(name, title, use, refs, text, size=W):
    head = f"FILE NAME: {name}.png\nSIZE: {size}\nATTACH THESE REFERENCES: {', '.join(r for r, _ in refs)}\nGRID: none, one whole picture.\n\n"
    body = "\n".join(f"Image {i + 1} is {what}" for i, (_, what) in enumerate(refs)) + f"\n\n{text}\n\nCartoon violence only, no blood. Strong light from below in green and warm lanterns at the sides. Fast, funny and dangerous. The upper fifth is dark and calm, because the name of the game is put there later.\n\n" + STYLE
    return name, title, use, "1 bild", head + body, [r for r, _ in refs]
STYLE = "Style: painted 2D game illustration exactly like the reference pictures. Crisp dark outline around every object, thick wet highlights, rich believable materials, one soft key light from the upper left and a thin cool rim light on the right. No lettering, no logo, no watermark, no frame."
TALL = "1024x1536 (portrait)"
ORDERS = [
    sheet("HUS1", "Byns hus", "Samma form, mycket bättre målning.", W, [("hus.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 3, 3,
        'The nine buildings of a small mining village at the edge of a giant hole, one in every cell, seen straight from the front. Thick dark outline, worn believable materials, wet highlights, warm light from inside and small funny details.',
        ['a clinic: crooked white plaster, a green cross, a drip stand, a door that has been kicked', 'a forge: black stone, a glowing furnace, a tall chimney, hammers on the wall', 'a gene lab: a green glass dome full of living slime, brass pipes', 'a mine lift: a small open cage with a bell and a warning lamp', 'a clone house: two tall violet tanks, something floats in one of them', 'a radio hut on wheels with a much too large antenna and a cat', 'a refinery of brass with a round belly and golden light in the windows', 'a tall wooden tower with a big wheel and ropes', 'a vault: thick stone and a giant round steel door with blue crystals'],
        'Same scale as in image 1. Every building stands on the lower edge of its cell, and the doors stay where they are.'),
    sheet("SAK1", "Maskiner och dörrar", "Samma form, mycket bättre målning.", W, [("maskiner.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 3,
        'Twelve machines and dangerous things from the mine, one in every cell. Thick dark outline, worn believable materials, wet highlights, warm light from inside and small funny details.',
        ['an explosive barrel seen from its end, with a glowing green lid', 'an electric coil with violet lightning', 'a thick icicle hanging down', 'a prism on a brass stand', 'a steam vent with a round iron lid over embers', 'a heavy crane weight', 'a thin sharp icicle hanging down', 'an iron-bound tunnel door with two lamps, open and black inside', 'a hanging ring covered in slime', 'a brass pneumatic tube', 'a round saw blade seen straight from the side, rusty and very sharp', 'a wooden crate with iron corners'],
        'Same scale as in image 1. Things that hang keep hanging, things that stand keep standing.'),
    sheet("GOLV1", "Plattformar 1", "Samma form, mycket bättre målning.", W, [("golv1.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 2, 8,
        'Long flat platforms to stand on, seen straight from the side, one in every cell. The upper edge is completely flat and straight all the way, the left and right ends are finished, and the middle can be repeated without a visible seam. Thick dark outline, worn believable materials, wet highlights, warm light from inside and small funny details.',
        ['old steel with mushrooms and rust', 'wet rock with glowing mushrooms under it', 'dark planks with thick snow', 'rusty copper dripping with green slime', 'brick and gutter from a sunken street', 'black lava stone with glowing cracks', 'purple rock with crystals under it', 'yellow and black hazard steel', 'twisted living roots', 'warm red wood with gold veins', 'soft deep moss', 'clear blue ice', 'a crust with bubbling lava on top', 'green poison pools in stone', 'cracked dry clay about to break', 'a pink rubber mat with springs under it'],
        'Same length and thickness as in image 1. Each one alone in the middle of its cell.'),
    sheet("GOLV2", "Plattformar 2", "Samma form, mycket bättre målning.", W, [("golv2.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 2, 5,
        'Long flat platforms to stand on, seen straight from the side, one in every cell. The upper edge is completely flat and straight all the way, the left and right ends are finished, and the middle can be repeated without a visible seam. Thick dark outline, worn believable materials, wet highlights, warm light from inside and small funny details.',
        ['the floor of a drill hall: heavy steel with lamps', 'the floor of an ice hall: thick ice with frozen things inside', 'the floor of a giant kitchen: greasy iron grating with green light under it', 'the floor of a forge: black iron with glowing seams', 'the floor of a crystal chapel: violet glass with gold edges', 'the floor of a control room: dark panels with red lines', 'a moving platform with small wheels and a chain', 'a tipping platform on a big hinge', 'a thin steel rail with grips under it', 'a wooden bridge with ropes and one missing plank'],
        'Same length and thickness as in image 1. Each one alone in the middle of its cell.'),
    sheet("FIENDE1", "Åtta gamla fiender, lugna", "Samma form, mycket bättre målning.", W, [("fiender1.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 2,
        'Eight enemies standing calmly before they notice the hero, one in every cell, seen from the side and facing right. Thick dark outline, worn believable materials, wet highlights, warm light from inside and small funny details.',
        ['a teal beetle with two red horns', 'a crystal creature that looks like a rock with teeth', 'a mushroom with a pink cap and feet', 'a yellow-green caterpillar', 'a round blue snow cannon on feet', 'an armoured guard with a glowing shield', 'a spider of thorns and bone with one eye', 'a blue electric jellyfish'],
        'Same scale as in image 1. Calm, a little stupid, full of character.'),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "omslag.jpg": "src/assets/art/scenes/cover-fall-wide.webp", "hus.jpg": "tools/bildjobb/ref/hus.jpg", "maskiner.jpg": "tools/bildjobb/ref/maskiner.jpg", "golv1.jpg": "tools/bildjobb/ref/golv1.jpg", "golv2.jpg": "tools/bildjobb/ref/golv2.jpg", "fiender1.jpg": "tools/bildjobb/ref/fiender1.jpg", "bossar.jpg": "tools/bildjobb/ref/bossar.jpg", "boss0.jpg": "tools/bildjobb/ref/boss0.jpg", "boss1.jpg": "tools/bildjobb/ref/boss1.jpg", "boss2.jpg": "tools/bildjobb/ref/boss2.jpg", "boss3.jpg": "tools/bildjobb/ref/boss3.jpg", "boss4.jpg": "tools/bildjobb/ref/boss4.jpg", "boss5.jpg": "tools/bildjobb/ref/boss5.jpg", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zcity.jpg": "ZONE:city", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "zroot.jpg": "ZONE:root", "zheart.jpg": "ZONE:heart", "zvault.jpg": "ZONE:vault", "zwell.jpg": "ZONE:well", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 12").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 12 pictures of act 11 (BOSS1, OMSLAG6, KLISTER1 and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 12 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT12").replace("90 MB", "25 MB")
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

