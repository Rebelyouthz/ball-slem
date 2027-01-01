"""New covers, card evolutions and stickers: python3 tools/bildjobb/chatgpt/akt11.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
    scene("OMSLAG6", "Alla bossar, liggande", "Nytt omslag till spelet, itch och Flow.", [COVER, VEX, BOSSES], 'Vex falls through the mine shaft straight towards the viewer in the middle of the picture, grinning with his tongue out, a pistol in each hand, one of them thrown and spinning in the air. Around him in a wide ring the six bosses reach for him from the walls, enormous and furious. Saw blades, coins and broken planks fly everywhere.', W),
    scene("OMSLAG6S", "Alla bossar, stående", "Nytt omslag till spelet, itch och Flow.", [COVER, VEX, BOSSES], 'Vex falls through the mine shaft straight towards the viewer in the middle of the picture, grinning with his tongue out, a pistol in each hand, one of them thrown and spinning in the air. Around him in a wide ring the six bosses reach for him from the walls, enormous and furious. Saw blades, coins and broken planks fly everywhere.', TALL),
    scene("OMSLAG7", "Jättevex, liggande", "Nytt omslag till spelet, itch och Flow.", [COVER, VEX, BOSSES], 'Vex has let loose his greatest power: he is gigantic, fills half of the picture, see-through and glowing, and has just swallowed a saw blade that turns in his belly. Tiny enemies run for their lives along broken platforms, a small purple slime rides on his head and cheers.', W),
    scene("OMSLAG7S", "Jättevex, stående", "Nytt omslag till spelet, itch och Flow.", [COVER, VEX, BOSSES], 'Vex has let loose his greatest power: he is gigantic, fills half of the picture, see-through and glowing, and has just swallowed a saw blade that turns in his belly. Tiny enemies run for their lives along broken platforms, a small purple slime rides on his head and cheers.', TALL),
    sheet("UTV1", "Åtta utvecklingar", "Kort som växer ihop.", W, [PARTS2, V], 4, 2,
        'Eight pictures for the rarest cards in the game, one in every cell: two cards have grown together into something new. Large, rich and funny emblems with a glow of their own.',
        ['a bouncing boot with a church bell in it', 'a hot dog pistol that shoots flames and mustard', 'a slime heart with a stomach and a tiny umbrella', 'a rope that is a snake of slime with a pistol in its mouth', 'a taxi meter on wings of coins', 'a pair of ghost boots stamping by themselves', 'an anvil with a parachute that has changed its mind', 'a small slime king in a throne of receipts'],
        "Same scale, same light in every cell."),
    sheet("KLISTER1", "Sexton klistermärken", "Till säsongen, Discord och itch.", W, [PARTS2, V], 4, 4,
        'Sixteen stickers of the hero from the reference picture, one in every cell, each with a thick white sticker edge. Strong clear feelings that work very small. No lettering.',
        ['laughing so hard that he melts', 'crying a fountain', 'furious with steam from the ears', 'in love with heart eyes', 'dead with crosses for eyes and a small halo', 'asleep with a bubble', 'shocked, the eyes fall out', 'cool with sunglasses', 'thumbs up', 'facepalm with a wet splash', 'sick and green in the face, more than usual', 'eating popcorn', 'party hat and confetti', 'thinking with a hand on the chin', 'waving goodbye from a hole', 'hugging a small purple slime'],
        "Same scale, same light in every cell."),
    sheet("BOSS1", "Borrväktaren, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss0.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a heavy mining drill on caterpillar tracks with a green glass dome, small worried lamp eyes and a huge spiral drill for a nose. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'empty', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
    sheet("BOSS2", "Kryomatriarken, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss1.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a tall ice queen of clear blue ice with a crown of icicles, a dress of frozen waves and cold light inside her chest. Dressed from neck to floor in thick ice armour. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'empty', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
    sheet("BOSS3", "Alkemistkolossen, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss2.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a giant copper and moss-green frog machine with yellow eyes, a cage for a mouth and a glass belly full of bubbling green soup. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'empty', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
    sheet("BOSS4", "Vulkansmeden, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss3.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a giant smith of black lava rock with glowing cracks, a beard of fire, a furnace with bars in the chest and a leather apron. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'the loose part from cell 5 of image 1, straight, with the joint to the left', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
    sheet("BOSS5", "Prismaserafen, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss4.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a crystal angel with a golden calm mask, a halo, folded arms and a body of purple prism glass. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'the loose part from cell 5 of image 1, straight, with the joint to the left', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
    sheet("BOSS6", "Overseer-9, ny målning", "Samma boss, mycket högre kvalitet.", W, [("boss5.jpg", "the boss as it looks in the game today, in the same order as the cells below. Keep the idea, the silhouette, the colours and the poses. Everything else must become much better."), COVER], 3, 2,
        'The same boss painted again as the most impressive creature in the game: a round red and black war machine with one enormous red eye, a purple dome and worn cannons. Thick dark outline, heavy believable materials, strong light and a lot of character in the face. Leave empty cells empty.',
        ['standing, ready, proud and dangerous: exactly the same pose and direction as in cell 1 of image 1', 'in the middle of the attack: same pose as in cell 2 of image 1, more force and more anger', 'badly damaged: same as cell 3 of image 1, cracks, smoke and a desperate look', 'defeated: same as cell 4 of image 1, broken and a little funny', 'the loose part from cell 5 of image 1, straight, with the joint to the left', 'empty'],
        "Same scale and same light in every cell, and the whole figure inside its cell."),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "omslag.jpg": "src/assets/art/scenes/cover-fall-wide.webp", "bossar.jpg": "tools/bildjobb/ref/bossar.jpg", "boss0.jpg": "tools/bildjobb/ref/boss0.jpg", "boss1.jpg": "tools/bildjobb/ref/boss1.jpg", "boss2.jpg": "tools/bildjobb/ref/boss2.jpg", "boss3.jpg": "tools/bildjobb/ref/boss3.jpg", "boss4.jpg": "tools/bildjobb/ref/boss4.jpg", "boss5.jpg": "tools/bildjobb/ref/boss5.jpg", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zcity.jpg": "ZONE:city", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "zroot.jpg": "ZONE:root", "zheart.jpg": "ZONE:heart", "zvault.jpg": "ZONE:vault", "zwell.jpg": "ZONE:well", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 11").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 20 pictures of act 10 (ARENA1, PRYL2, MINEHD and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 20 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT11").replace("90 MB", "25 MB")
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

