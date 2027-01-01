"""Villagers, weapons, chests and the walls of the shaft, painted again in the same shapes: python3 tools/bildjobb/chatgpt/akt13.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
    sheet("FOLK1", "Byborna", "Samma form, mycket bättre målning.", W, [("folk1.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 2,
        'The people of a small mining village, whole figures, one in every cell, standing. Full of character: big expressive faces, worn clothes, strong silhouettes. They must fit next to the village on the cover picture. Thick dark outline, worn believable materials, wet highlights and small funny details.',
        ['an old engineer with a white beard, yellow overalls and a huge spanner', 'an old scientist with white hair, round green goggles, a leather apron and a glowing flask', 'a large sad kind old slime man, patched together, with a bandage over one eye', 'a young radio operator with black hair, glasses, headphones and a yellow jacket', 'a tall bald doctor in a long dark coat with a secret smile', 'a strong smith with red hair, a leather apron and a hammer', 'a round merchant in a purple coat with bottles on the back and a lantern', 'a wooden barrel used as a shop counter with a purple cloth'],
        'Same scale as in image 1. All of them stand on the same height as in image 1.'),
    sheet("VAPEN2", "Vapnen", "Samma form, mycket bättre målning.", W, [("vapen2.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 3,
        'Ten strange weapons and two small treasures, one in every cell, seen from the side and pointing the same way as in image 1. Thick dark outline, worn believable materials, wet highlights and small funny details.',
        ['a cannon shaped like a coffin with a skull in the muzzle', 'a violet gravity tube', 'a rusty harpoon gun', 'a spool with a red glowing wire', 'a round saw blade with green glowing veins', 'an old yellow mining revolver', 'a slim rail gun with cyan light', 'a heavy double-barrelled shotgun', 'a white swarm launcher with pink cells', 'a green snot pistol that drips', 'a pocket watch of old gold with violet numbers', 'a round shield of cyan glass in a steel ring'],
        'Same scale as in image 1. Handles and muzzles stay exactly where they are.'),
    sheet("PRYL4", "Kistor och lösa saker", "Samma form, mycket bättre målning.", W, [("prylar2.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 3,
        'Twelve things from the mine, one in every cell. Thick dark outline, worn believable materials, wet highlights and small funny details.',
        ['a stone altar with a violet flame', 'an old white medicine machine with a green cross', 'a cluster of cyan crystals on a rock', 'an oil lantern that is lit', 'a red barrel of dynamite with a fuse', 'a steel ventilator with a fan and steam', 'a closed golden treasure chest', 'the same golden chest wide open, full of light and coins', 'a closed simple wooden chest', 'the same wooden chest wide open with a few coins', 'a big round boulder with a face that is almost not there', 'a leaning stack of wooden crates'],
        'Same scale as in image 1. The closed and the open chest have the bottom in the same place.'),
    sheet("VAGG1", "Schaktets väggar", "Samma form, mycket bättre målning.", W, [("vaggar1.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 5, 1,
        'Five tall narrow strips of wall for the sides of a mine shaft, seen straight from the front, one in every cell. The upper edge and the lower edge must fit together without a visible seam, because each strip is repeated downwards many times. Straight left and right edges, no perspective. Thick dark outline, worn believable materials, wet highlights and small funny details.',
        ['old brick and timber with a small lamp', 'dark wet rock with cyan and pink glowing mushrooms', 'thick blue ice with a lighter middle', 'mossy black stone with green slime in the cracks', 'crooked city brick with small lit windows'],
        'Each strip fills exactly the same rectangle as in image 1.'),
    sheet("VAGG2", "Schaktets väggar 2", "Samma form, mycket bättre målning.", W, [("vaggar2.jpg", 'the old pictures from the game, in the same order as the cells below. Keep what each thing is, its outline, its proportions, its direction and its place in the cell EXACTLY, because the game is built around these shapes. Only the painting becomes much better.'), COVER], 4, 1,
        'Four tall narrow strips of wall for the sides of a mine shaft, seen straight from the front, one in every cell. The upper edge and the lower edge must fit together without a visible seam, because each strip is repeated downwards many times. Straight left and right edges, no perspective. Thick dark outline, worn believable materials, wet highlights and small funny details.',
        ['black stone with veins of lava', 'violet rock full of crystals', 'braided living roots, light wood', 'dark green flesh of a kind giant with glowing veins'],
        'Each strip fills exactly the same rectangle as in image 1.'),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "omslag.jpg": "src/assets/art/scenes/cover-fall-wide.webp", "folk1.jpg": "tools/bildjobb/ref/folk1.jpg", "vapen2.jpg": "tools/bildjobb/ref/vapen2.jpg", "prylar2.jpg": "tools/bildjobb/ref/prylar2.jpg", "vaggar1.jpg": "tools/bildjobb/ref/vaggar1.jpg", "vaggar2.jpg": "tools/bildjobb/ref/vaggar2.jpg", "hus.jpg": "tools/bildjobb/ref/hus.jpg", "maskiner.jpg": "tools/bildjobb/ref/maskiner.jpg", "golv1.jpg": "tools/bildjobb/ref/golv1.jpg", "golv2.jpg": "tools/bildjobb/ref/golv2.jpg", "fiender1.jpg": "tools/bildjobb/ref/fiender1.jpg", "bossar.jpg": "tools/bildjobb/ref/bossar.jpg", "boss0.jpg": "tools/bildjobb/ref/boss0.jpg", "boss1.jpg": "tools/bildjobb/ref/boss1.jpg", "boss2.jpg": "tools/bildjobb/ref/boss2.jpg", "boss3.jpg": "tools/bildjobb/ref/boss3.jpg", "boss4.jpg": "tools/bildjobb/ref/boss4.jpg", "boss5.jpg": "tools/bildjobb/ref/boss5.jpg", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zcity.jpg": "ZONE:city", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "zroot.jpg": "ZONE:root", "zheart.jpg": "ZONE:heart", "zvault.jpg": "ZONE:vault", "zwell.jpg": "ZONE:well", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 13").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 5 pictures of act 12 (HUS1, SAK1, GOLV1, GOLV2 and FIENDE1), and not the ones before them").replace("Your last 26 pictures", "Your last 5 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT13").replace("90 MB", "25 MB")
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

