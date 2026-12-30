"""Fifteen big pictures painted again as large as possible: the film, the first slope, the village, the cart: python3 tools/bildjobb/chatgpt/akt14.py <out.zip>  (from the root). Uses the package maker of act 3."""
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
def again(name, title, ref, size, what, who):
    head = f"FILE NAME: {name}.png\nSIZE: exactly the same proportions as image 1 ({size}), and as large as you can: 3072 pixels wide is best\nATTACH THESE REFERENCES: {ref}, omslag.jpg\nGRID: none, one whole picture.\n\n"
    body = ("Image 1 is THE PICTURE TO WORK ON. It is from the game and it is good, but it is older and softer than everything else now. Keep the composition, the camera, the proportions, the colours, where the light comes from and the place of EVERY object and figure exactly, because the game lays moving light, sparks and eyes on top of it. This is a restoration, not a new idea.\n"
            "Image 2 is a finished cover of the game. That is the quality to reach: the same thick outlines, wet highlights, materials and richness.\n\n"
            f"What it shows: {what}.\n\n"
            + ("Nobody is in the picture: no people, no slimes, no faces.\n\n" if who == "nobody" else "The figures keep their faces, their clothes, their poses and their places.\n\n")
            + "Work on it twice. First paint every surface again: wet stone, wood grain, rust, cloth, glass and slime, sharp clean edges, deeper shadows and richer lantern light. Then look at it at full size, clean up anything soft, smeared or crooked, add three small funny details at the edges, and upscale it with a high quality method.\n\n" + STYLE)
    return name, title, "Samma bild i mycket högre kvalitet.", "1 bild", head + body, [ref, "omslag.jpg"]
STYLE = "Style: painted 2D game illustration exactly like image 2. Crisp dark outline around every object, thick wet highlights, rich believable materials. No lettering, no logo, no watermark, no signature, no frame."
ORDERS = [
    again("BYHD", "Byns bakgrund", "zone-surface.jpg", "1344 x 576", 'the great cave behind the mining village: cold light falling from a crack far above, tiny houses on ledges in the distance, lanterns, stalactites. The lower third stays dark and calm because the houses stand there', "nobody"),
    again("RASHD", "Raset, där spelet börjar", "zone-slide.jpg", "2100 x 900", 'the first place in the game: a mountain slope where half a village has slid down, crooked houses, broken beams, stones, dust in a cold light', "nobody"),
    again("TUNNELHD", "Sidotunnlarna", "zone-tunnel.jpg", "1024 x 576", 'a side tunnel cut in blue rock with old timber frames. Today it is far too empty: give the rock, the timber, the cables and the lamps along the edges real detail, and keep the middle calm', "nobody"),
    again("GATANHD", "Kvarnens gata", "zone-street.jpg", "2333 x 1000", 'a sunken half-timbered street at night deep in the mountain, lamps in the windows, wet roofs', "nobody"),
    again("ROTHD", "Rötterna", "zone-root.jpg", "1008 x 816", 'a shaft of giant living roots with small lamps like drops of gold', "nobody"),
    again("HJARTAHD", "Hjärtat", "zone-heart.jpg", "1008 x 816", 'a warm living shaft of dark green flesh with glowing veins, kind and enormous', "nobody"),
    again("FILM1HD", "Introfilmen 1", "film-hero.jpg", "1920 x 1080", 'the old green slime hero swings on a rope of slime with a jar of lamps in the hand, above a village that is falling apart', "same"),
    again("FILM2HD", "Introfilmen 2", "film-party.jpg", "1920 x 1080", 'the old green slime blows a horn at a village feast, everybody cheers under lanterns', "same"),
    again("FILM3HD", "Introfilmen 3", "film-two.jpg", "1920 x 1080", 'a glove writes a number on the lid of a glass jar, inside the jar sits a small green slime', "same"),
    again("FILM4HD", "Introfilmen 4", "film-hooks.jpg", "1920 x 1080", 'an empty wooden hall with a long row of hooks and lamps, one single jar glows green', "same"),
    again("VAGN1HD", "Vagnen: stationen", "zone-cart-station.jpg", "1960 x 840", 'a mine cart station with rails, a crane, a tunnel mouth and warm lamps', "nobody"),
    again("VAGN2HD", "Vagnen: backen", "zone-cart-hill.jpg", "1960 x 840", 'timbered tunnels in several floors with rails between them', "nobody"),
    again("VAGN3HD", "Vagnen: bron", "zone-cart-bridge.jpg", "1960 x 840", 'a long low rail bridge through an enormous cave, one ray of light from above', "nobody"),
    again("VAGN4HD", "Vagnen: berg- och dalbanan", "zone-cart-coaster.jpg", "1960 x 840", 'a wild wooden roller coaster of rails through a cave with green waterfalls', "nobody"),
    again("VAGN5HD", "Vagnen: stupet", "zone-cart-drop.jpg", "1440 x 810", 'a broken rail that ends in the air above a green abyss, a lantern on the last post', "nobody"),
]
tail = tail.replace('"festen.jpg"', '"delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "omslag.jpg": "src/assets/art/scenes/cover-fall-wide.webp", "zone-surface.jpg": "src/assets/art/world/zone-surface.webp", "zone-slide.jpg": "src/assets/art/zone-slide.webp", "zone-tunnel.jpg": "src/assets/art/world/zone-tunnel.webp", "zone-street.jpg": "src/assets/art/zone-street.webp", "zone-root.jpg": "src/assets/art/world/zone-root.webp", "zone-heart.jpg": "src/assets/art/world/zone-heart.webp", "film-hero.jpg": "src/assets/art/scenes/film-hero.webp", "film-party.jpg": "src/assets/art/scenes/film-party.webp", "film-two.jpg": "src/assets/art/scenes/film-two.webp", "film-hooks.jpg": "src/assets/art/scenes/film-hooks.webp", "zone-cart-station.jpg": "src/assets/art/zone-cart-station.webp", "zone-cart-hill.jpg": "src/assets/art/zone-cart-hill.webp", "zone-cart-bridge.jpg": "src/assets/art/zone-cart-bridge.webp", "zone-cart-coaster.jpg": "src/assets/art/zone-cart-coaster.webp", "zone-cart-drop.jpg": "src/assets/art/zone-cart-drop.webp", "folk1.jpg": "tools/bildjobb/ref/folk1.jpg", "vapen2.jpg": "tools/bildjobb/ref/vapen2.jpg", "prylar2.jpg": "tools/bildjobb/ref/prylar2.jpg", "vaggar1.jpg": "tools/bildjobb/ref/vaggar1.jpg", "vaggar2.jpg": "tools/bildjobb/ref/vaggar2.jpg", "hus.jpg": "tools/bildjobb/ref/hus.jpg", "maskiner.jpg": "tools/bildjobb/ref/maskiner.jpg", "golv1.jpg": "tools/bildjobb/ref/golv1.jpg", "golv2.jpg": "tools/bildjobb/ref/golv2.jpg", "fiender1.jpg": "tools/bildjobb/ref/fiender1.jpg", "bossar.jpg": "tools/bildjobb/ref/bossar.jpg", "boss0.jpg": "tools/bildjobb/ref/boss0.jpg", "boss1.jpg": "tools/bildjobb/ref/boss1.jpg", "boss2.jpg": "tools/bildjobb/ref/boss2.jpg", "boss3.jpg": "tools/bildjobb/ref/boss3.jpg", "boss4.jpg": "tools/bildjobb/ref/boss4.jpg", "boss5.jpg": "tools/bildjobb/ref/boss5.jpg", "zmine.jpg": "ZONE:mine", "zglow.jpg": "ZONE:glow", "zcity.jpg": "ZONE:city", "zfrost.jpg": "ZONE:frost", "zacid.jpg": "ZONE:acid", "zmagma.jpg": "ZONE:magma", "zcrystal.jpg": "ZONE:crystal", "zcore.jpg": "ZONE:core", "zroot.jpg": "ZONE:root", "zheart.jpg": "ZONE:heart", "zvault.jpg": "ZONE:vault", "zwell.jpg": "ZONE:well", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 14").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 5 pictures of act 13 (FOLK1, VAPEN2, PRYL4, VAGG1 and VAGG2), and not the ones before them").replace("Your last 26 pictures", "Your last 5 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT14").replace("90 MB", "25 MB")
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

## All of these are big pictures

1. Do them in the order of the list. The first ones are seen by every player.
2. Paint each one again and then work on it once more at full size, as its prompt says.
3. Keep the exact proportions of the reference, and upscale it with a high quality method: 3072 pixels wide is best, 2048 is the least.
4. Write a short note, `Abyssal-Slime-AKT14.md`, with the size of every picture and anything that moved.
"""
out = sys.argv[1]
with zipfile.ZipFile(out) as a, zipfile.ZipFile(out + ".ny", "w", zipfile.ZIP_DEFLATED) as b:
    for n in a.namelist():
        d = a.read(n)
        b.writestr(n, d.decode() + HD if n == "START-HERE.md" else d)
shutil.move(out + ".ny", out)

