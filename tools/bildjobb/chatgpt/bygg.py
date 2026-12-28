"""Builds the package for whoever makes the pictures by hand in ChatGPT: one text file per picture, references and a list.

python3 tools/bildjobb/chatgpt/bygg.py <last package.zip> <out.zip>   (run from the root of the project, needs Pillow)
"""
import io, sys, zipfile
from PIL import Image

STYLE = """Style: painted 2D game illustration exactly like the reference pictures. Crisp dark outline around every object, thick wet highlights, rich believable materials (worn steel, brass, old leather, cracked enamel, glossy gel), one soft key light from the upper left and a thin cool rim light on the right. Strong readable silhouette that still works when the object is only as big as a thumbnail."""
CLEAR = """Isolated on a transparent background: zero white outline, zero outer glow, zero drop shadow, clean silhouette edges. Gel and glass may be partly see-through."""
NONE = "No lettering, no logo, no watermark, no signature, no frame around the picture."
VEX = "Vex, the hero: a glossy emerald green dome of jelly with a thick black outline, two big white eyes with green irises, heavy black eyebrows and two loose mitten hands with three fingers and a thumb, no arms, no legs, no nose. Copy him exactly."
GRID = "One sprite sheet with a grid of exactly {c} columns and {r} rows: {n} separate pictures in cells of exactly the same size. Everything sits alone in the middle of its own cell with clear empty space on all four sides. Nothing touches or crosses into the next cell, nothing is cut off, and no grid lines are drawn."
W, H, Q = "1536x1024 (landscape)", "1024x1536 (portrait)", "1024x1024 (square)"

BOSSES = [
    ("borrvaktaren", "Borrväktaren", "the drill guard: a rust orange mining machine on black caterpillar tracks, a green glass dome with slime on its back, two small round yellow eyes and a long black screw drill for a nose", 2, 2, W,
     ["standing still, bored, the drill pointing slightly down", "attack: rearing up on the back of its tracks, the drill spinning and glowing red hot at the tip", "hurt: the dome cracked, one eye a dead lamp, sparks, the plates bent open", "beaten: on its side with the tracks in the air, the drill bent like a wilted flower, still polite"],
     "It lies on its back in a crater it has drilled itself, tracks in the air, the drill bent like a wilted flower. Vex sits on its belly with a yellow helmet far too large for him and drinks coffee out of a jar lid."),
    ("kryomatriarken", "Kryomatriarken", "the cryo matriarch: a tall queen of pale blue ice with a crown of ice spikes, sharp shoulder plates, a wide skirt that ends in icicles and glowing cyan eyes", 4, 1, W,
     ["standing still, chin raised, hands at her sides", "attack: both arms thrown up, a fan of long icicles growing out of her hands", "hurt: a deep crack from shoulder to hip, one shoulder plate gone, water running", "beaten: half melted into a puddle, the crown askew, relieved, eyes closed"],
     "She has melted to a small old lady of slush in a tin tub, wrapped in a knitted blanket, feet in warm water, very content. Vex holds an umbrella over her and wears her ice crown, which is dripping down his forehead."),
    ("alkemistkolossen", "Alkemistkolossen", "the alchemist colossus: an enormous riveted copper green frog machine with bulging yellow eyes, a wide toothy grin, and a round glass belly full of bubbling green acid", 2, 2, W,
     ["standing still, hands on the glass belly, pleased with the soup", "attack: mouth wide open, leaning back, a wave of green acid on its way out", "hurt: the belly glass cracked with leaks, one eye spinning the wrong way", "beaten: sitting on its rear, the belly empty, tongue hanging out, a ladle on its head"],
     "It sits on the floor of its kitchen with an empty belly like a goldfish bowl. Vex swims around inside the belly with a snorkel. The colossus looks down at him with crossed eyes and a chef's hat over one of them."),
    ("vulkansmeden", "Vulkansmeden", "the volcano smith: a giant of black cracked rock with glowing lava in the cracks, a beard of fire, a furnace with bars in his chest, a leather apron and fists like anvils", 2, 2, W,
     ["standing still, breathing heavily, the furnace low", "attack: both fists raised over his head with a huge steel hammer, the furnace white hot", "hurt: down on one knee, cracks wide open, lava dripping, the beard nearly out", "beaten: on both knees, cooled to grey, the hammer laid down, a small relieved smile"],
     "He has finally been told to stop. He lies asleep on a mountain of saw blades with his hammer as a pillow and a tiny blanket on his stomach. Vex tiptoes past with one finger in front of his mouth, grilling a sausage over the furnace in his chest."),
    ("prismaserafen", "Prismaserafen", "the prism seraph: a floating archivist of purple and magenta crystal with a calm golden face with closed eyes, a golden halo, a turquoise crystal on the forehead, golden crossed hands and a body that ends in a long point", 4, 1, W,
     ["floating, arms crossed, eyes closed", "attack: arms spread, eyes open and shining, crystal wings unfolded, beams of light between the hands", "hurt: the golden mask split down the middle, wings chipped, the halo tilted", "beaten: arms hanging, the mask in one hand, a small tired crystal face behind it"],
     "The great archive after closing time. The seraph sits on a far too small office chair with the halo hung on a coat hook, massaging the bridge of the golden mask. Vex sorts coloured crystals into boxes and has two wings of paper taped to his back."),
    ("overseer-9", "Overseer-9", "Overseer-9: a great round dark red steel eye with a black pupil and a glowing red iris, a purple glass dome on top, thick antennas and steel arms folded along its sides", 2, 2, W,
     ["hovering, the iris half closed, watching", "attack: the arms unfolded like a spider's, the iris wide open and burning, plates raised", "hurt: the lens cracked, one antenna broken, cables hanging, the iris flickering between red and green", "beaten: the lid nearly closed, the light warm and weak, the arms let down, at peace"],
     "The huge eye rests on the bottom of the shaft with its lid closed for the first time ever and holds up nothing at all. Vex has put his small lantern in front of it and leans against it, and the two of them sit in silence. Warm, sad and a little funny: somebody has hung a tiny nightcap on its antenna."),
]
BOSS_FILES = {b[0]: f"src/assets/art/world/bx_{i}.webp" for i, b in enumerate(BOSSES)}


def sheet(name, title, use, size, refs, cols, rows, intro, cells, tail="Same viewing angle, same scale and same light in every cell."):
    n = cols * rows
    assert len(cells) == n, (name, len(cells), n)
    lines = [f"Row {r + 1}: " + "; ".join(f"({r * cols + c + 1}) {cells[r * cols + c]}" for c in range(cols)) + "." for r in range(rows)]
    head = f"FILE NAME: {name}.png\nSIZE: {size}\nATTACH THESE REFERENCES: {', '.join(r for r, _ in refs)}\nGRID: {cols} columns, {rows} rows, {n} cells. Same size on every cell, nothing crosses a cell border.\n\n"
    body = "\n".join(f"Image {i + 1} is {what}" for i, (_, what) in enumerate(refs)) + "\n\n" + GRID.format(c=cols, r=rows, n=n) + " " + intro + "\n\n" + "\n".join(lines) + f"\n\n{tail}\n\n{STYLE}\n\n{CLEAR}\n\n{NONE}\n"
    return name, title, use, f"{cols}×{rows}", head + body, [r for r, _ in refs]


def scene(name, title, use, refs, text):
    head = f"FILE NAME: {name}.png\nSIZE: {W}\nATTACH THESE REFERENCES: {', '.join(r for r, _ in refs)}\nGRID: none, one whole picture.\n\n"
    body = "\n".join(f"Image {i + 1} is {what}" for i, (_, what) in enumerate(refs)) + f"\n\nOne wide painted scene that fills the whole picture. {text}\n\nThe middle of the picture tells the joke. Keep the lowest fifth calm and dark, because words are put there later, and keep everything important away from the outer edges. Deep mine at night, lanterns with warm amber light against teal green shadow, wet floor with reflections, small drops and dust in the air. Dry black humour, warm at heart, nothing gory.\n\n{STYLE}\n\n{NONE}\n"
    return name, title, use, "1 bild", head + body, [r for r, _ in refs]


V = ("vex.jpg", VEX)
SCENE = ("kapitel.jpg", "a finished scene from the game. Same way of painting, same light and same depth.")
first, second = [], []
first.append(sheet("V01", "Vex har ont", "Vex bild på radion och i samtalen när han är skadad. I dag ser han lika glad ut hela tiden.", W, [V, ("vex-miner.jpg", "finished faces of Vex from the game. Make the new ones in exactly the same series: same size, same angle, same way of painting.")], 4, 3,
    "Twelve portraits of Vex when he is hurt. Head and hands only. Funny and sorry for himself, never disgusting: the blood is a few cartoon drops.",
    ["squinting with one eye, teeth clenched, one red drop on the forehead", "both eyes bloodshot, eyebrows furious, a bite taken out of the side of his head", "crying two fountains, lower lip trembling", "dizzy, eyes as spirals, small stars around his head",
     "a sticking plaster in a cross on the forehead, brave smile, one tear", "a bandage around his head like a turban, one eye peeking out", "a hole straight through him that he looks down into with one raised eyebrow", "a saw blade stuck in his head like a hat, pretending that nothing has happened",
     "one eye hanging on a slime thread, the other one looking at it", "half melted, chin on the ground, tired of everything", "nearly dead: grey green, tongue out, one eye half open, a small white flag in his hand", "patched together with big stitches, proud, thumb up"],
    "Same viewing angle, same size and same light in every cell, so that the pictures can replace each other."))
for i, (ref, name, what, c, r, size, poses, _) in enumerate(BOSSES):
    first.append(sheet(f"BOSS{i + 1}", f"{name}: fyra poser", f"{name} får röra sig: stå, slå, ha ont och ge upp. I dag har bossen en enda bild.", size, [(f"boss-{ref}.jpg", f"{what}. Copy the design, the colours and the proportions exactly.")], c, r,
        "The same boss four times, whole figure, seen from the same distance. It must look like the same painting in four poses, because the pictures replace each other in the fight.", poses,
        "Same scale, same light and the feet or the lowest point on the same height in every cell."))
first.append(sheet("E01", "Elvas miner", "Elva pratar i slutet av spelet och har ingen bild alls.", W, [("folk-stil.jpg", "finished talking pictures of the people in the village. Same size, same angle and same way of painting."), ("elva.jpg", "Elva, eight years old, the girl at the table: long messy curly brown hair with a fringe, brown eyes, rosy cheeks and a red knitted jumper. Her red hooded coat hangs on the chair to the left. Copy the girl from here, and nothing else in the picture.")], 4, 3,
    "Twelve portraits of the same girl, Elva, eight years old, fully dressed in her red knitted jumper and the red hooded coat, head and shoulders. She has slept for nine years and has just woken up at the bottom of a mine, and is more curious than afraid.",
    ["asleep, a green shimmer on her cheek", "one eye open, still half asleep", "a huge yawn", "calm, listening", "surprised, eyebrows high", "a wide smile with a missing front tooth", "laughing out loud", "suspicious, one eyebrow raised", "sad, eyes on the floor", "very serious, counting on her fingers", "blowing hair away from her face, stubborn", "happy tears"],
    "Same viewing angle, same size and same light in every cell, so that the pictures can replace each other."))
for i, (ref, name, what, _c, _r, _s, _p, after) in enumerate(BOSSES):
    second.append(scene(f"SLUT{i + 1}", f"{name}, uppsagd", f"Bilden bakom segern när {name} är slagen.", [(f"boss-{ref}.jpg", f"{what}. Copy the design exactly."), V, SCENE], after))
second.append(sheet("P01", "Personalaktens skrivbord", "Stämpelspelet i Kärnarkivet i akt 3, där Vex måste styrka att han är död.", Q, [("saker.jpg", "finished objects from the game. Use the same materials, thickness of line, light and amount of detail.")], 4, 4,
    "Things on the desk of a personnel department where nobody has worked for nine years. Papers have grey lines instead of writing.",
    ["a yellowed form with grey lines and a green edge", "the same form with a red edge", "the same form with a purple edge", "a form in two copies with carbon paper between them",
     "a big rubber stamp with a green handle", "a big rubber stamp with a red handle", "a big rubber stamp with a purple handle", "a round ink pad in a dented tin",
     "a green ink print of a skull that smiles", "a red ink print of a cross", "a purple ink print of two halves of a slime", "a brass desk bell with a slime drop on it",
     "a tower of papers that is about to fall", "a ticket dispenser with an endless paper tail", "a small hatch of brass with bars, half open, dark inside", "a dried pot plant with a tiny watering can"]))


def jpg(im, side=1000, back=(24, 34, 40)):
    im = im.convert("RGBA")
    bg = Image.new("RGBA", im.size, back + (255,))
    bg.alpha_composite(im)
    bg.thumbnail((side, side))
    out = io.BytesIO()
    bg.convert("RGB").save(out, "JPEG", quality=90)
    return out.getvalue()


def main(old, out):
    was = zipfile.ZipFile(old)
    texts = {n.split("/")[-1]: was.read(n).decode() for n in was.namelist() if n.endswith(".txt") and "/referenser/" not in n and "nyckel" not in n.lower()}
    refs = {n.split("/")[-1]: was.read(n) for n in was.namelist() if "/referenser/" in n and n.lower().endswith((".jpg", ".png"))}
    folder = "tools/bildjobb/ref/"
    for r in ("vex.jpg", "saker.jpg"):
        refs.setdefault(r, open(folder + r, "rb").read())
    for ref, path in BOSS_FILES.items():
        refs[f"boss-{ref}.jpg"] = jpg(Image.open(path))
    refs["vex-miner.jpg"] = jpg(Image.open("src/assets/art/cards/faces_vex.webp"), 1200)
    refs["kapitel.jpg"] = jpg(Image.open("src/assets/art/scenes/story-h10.webp"), 1400)
    refs["folk-stil.jpg"] = jpg(Image.open("src/assets/art/cards/faces_radio.webp"), 1200)
    meal = Image.open("src/assets/art/scenes/story-h22.webp")
    w, h = meal.size
    refs["elva.jpg"] = jpg(meal.crop((int(w * 0.38), int(h * 0.38), int(w * 0.64), int(h * 0.98))), 1000)
    rows, files, no = [], [], 0
    for step, group in (("1-VIKTIGAST", first), ("2-SEN", second)):
        for name, title, use, grid, text, need in group:
            no += 1
            assert all(r in refs for r in need), (name, need)
            files.append((f"{step}/{no:02d}-{name}.txt", text))
            rows.append((step, no, name, title, grid, use))
    for f in sorted(texts):
        no += 1
        name = f.split("-", 1)[1][:-4]
        files.append((f"3-FORRA-GANGENS/{no:02d}-{name}.txt", texts[f]))
        rows.append(("3-FORRA-GANGENS", no, name, "", "", ""))
    guide = open("tools/bildjobb/chatgpt/LAS-MIG.md", encoding="utf8").read()
    table = "\n".join(f"| {n} | `{name}.png` | **{title}** | {grid} | {use} |" for s, n, name, title, grid, use in rows if title)
    old_names = ", ".join(f"`{r[2]}.png`" for r in rows if not r[3])
    guide = guide.replace("{LISTA}", table).replace("{GAMLA}", old_names).replace("{ANTAL}", str(len(first)))
    with zipfile.ZipFile(out, "w", zipfile.ZIP_DEFLATED) as z:
        z.writestr("Bilder-2/LÄS-MIG-FÖRST.md", guide)
        for f, text in files:
            z.writestr(f"Bilder-2/{f}", text)
        used = {r.strip() for _, t in files for line in t.split("\n") if line.startswith("ATTACH THESE REFERENCES:") for r in line.split(":", 1)[1].split(",")}
        missing = used - set(refs)
        assert not missing, missing
        for r in sorted(used):
            z.writestr(f"Bilder-2/referenser/{r}", refs[r])
    print(len(files), "texter,", len(used), "referenser")


if __name__ == "__main__":
    main(sys.argv[1], sys.argv[2])
