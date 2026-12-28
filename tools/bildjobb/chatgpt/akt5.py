"""The pictures that act 5, the ending and the new things need: python3 tools/bildjobb/chatgpt/akt5.py <out.zip>  (from the root). Uses the package maker of act 3."""
import sys
sys.path.insert(0, "tools/bildjobb/chatgpt")
src = open("tools/bildjobb/chatgpt/akt3.py").read()
head, rest = src.split("ORDERS = [", 1)
tail = rest[rest.index("REFS = {"):]
exec(head)
MOTHER = ("mor.jpg", "your own finished picture of Mother, an enormous gentle woman of green slime, with Elva asleep in her hands. Copy her face, her colour, her glow and the girl exactly.")
ELVA = ("elva.jpg", "your own finished sheet of Elva, eight years old: messy brown hair, red knitted jacket, brown trousers, rubber boots and a small mining lamp. Copy her exactly.")
DEEP = ("djupet.jpg", "your own finished background from the deepest part of the game. Same way of painting, same light and same depth.")
THINGS = ("saker.jpg", "finished objects from the game. Use the same materials, thickness of line, light and level of detail.")
FOES = ("fiender.jpg", "four finished enemies from the game. Same thick dark outline, same way of painting, same light, same level of detail and same sort of humour.")
ORDERS = [
    sheet("FOES1", "Åtta nya fiender", "Nya fiender på väg ner. Varje ska kännas igen på en halv sekund.", W, [FOES], 4, 2,
        "Eight new enemies of an abandoned mine, one in every cell, seen from the side and facing right. Funny and a little disgusting, never cute. Whole figure.",
        ["a living rubber stamp with short legs, a wooden handle as a head and an angry face on the ink pad", "a frog of thick green bottle glass with bubbles in it and an enormous throat", "a scruffy bat whose legs are a pair of giant rusty scissors, wide open, with a greedy grin, flying",
         "a small grey bookkeeper made of folded forms, with a tie and dead tired eyes, running away with a sack of gold coins", "a pale, half see-through librarian of dust and cobwebs with one long finger in front of the mouth", "a piece of stone floor that has got up: a flat slab with teeth along the edge and two small eyes",
         "a bad copy of a green slime ball, sewn together of old gloves, with button eyes and a stitched smile, holding a pistol the wrong way round", "the head of a huge worm in a suit of mine-cart plates with a drill as a nose, and one round loose segment of its body beside it"],
        "Same scale, same light, and the feet on the same height in every cell."),
    sheet("VAPEN1", "Harpunen och Snorkråkan", "Två helt nya vapen och det som hör till dem.", W, [THINGS], 4, 2,
        "Eight things for a game. The weapons are seen exactly from the side and point to the right.",
        ["a harpoon gun built of a bicycle handlebar, a brass pipe and a spring, with a barbed hook in front", "only the hook, with a bit of steel wire behind it", "a gun shaped like a big swollen nose of green rubber on a pistol grip, with a drop at the tip",
         "a lump of thick yellow green slime flying to the right with a tail", "a wide puddle of the same slime, seen from the side, with bubbles", "a worn mop in a dented bucket", "a film clapperboard with blank fields, a little open", "a jar of lingonberry jam with a cloth over the lid and a blank label"],
        "Same light in every cell."),
    sheet("ELVA2", "Elvas ansikte", "Elvas porträtt när hon pratar. Samma flicka, tolv miner.", W, [ELVA], 4, 3,
        "Twelve portraits of Elva, head and shoulders, seen from the front. Large eyes that say everything.",
        ["calm, looking at you", "talking, happy", "talking, eager, eyebrows up", "laughing, eyes shut, the gap between the teeth showing", "sleepy, one eye open", "frightened", "sad, about to cry but trying not to", "crying and smiling at the same time",
         "angry, cheeks puffed out", "thinking, looking up to the left", "very suspicious, one eyebrow up", "amazed, mouth wide open"],
        "Same size, same place in the cell and same light in every cell, so that they can be swapped while she talks."),
    sheet("KROPP1", "Alla du har varit", "Vex gamla kroppar, som bär honom uppåt i akt 5. Svart humor.", W, [V], 4, 3,
        "Twelve old bodies of Vex, green slime balls who have all died in different ways and do not let it bother them. Funny, no blood. Whole figure, seen from the front.",
        ["cut in three slices that still hold hands", "as flat as a pancake, thumb up", "with a neat round hole through the middle, looking through it", "frozen in a block of ice, waving", "half melted, in a puddle, smiling", "burnt black with smoke coming out, blinking",
         "with the head under the arm", "pressed into a square", "with nine arrows and springs in him, proud", "chewed, with bite marks along one side", "as small as a berry, on a stone", "patched with needle and thread, a bandage over one eye"],
        "Same light in every cell, and the feet on the same height."),
    scene("BAK1", "Titta bakom dig", "Vem ska hålla uppe berget? Alla du har varit.", [MOTHER, V],
        "Seen from behind Vex, who is tiny in the foreground and has just turned round. Behind him, all the way into the dark of the enormous green cave, stand hundreds of green slime balls in a queue: sliced, flat, frozen, burnt, patched, with holes in them. They hold up the cracked ceiling of rock together with their stubby hands, squabbling and grinning. A very old, bandaged one stands first in the queue. To the right Mother looks at them, moved to tears. Golden light."),
    room("UPP1", "Uppåt", "Bakgrunden när allt rasar och Vex springer uppåt, stafetten i akt 5.", [DEEP],
        "Looking up through a mine shaft that is falling apart: broken stairs and rails along both walls, stones and beams in mid-air, dust with rays of warm light through it, and high up a small round opening with a night sky and one star. Dramatic and hopeful."),
    scene("KANT1", "Elva", "Kaelen räknar lampor vid kanten, som varje kväll. Det bästa ögonblicket i spelet.", [FOLK, ELVA, V],
        "Night, by the edge of the great hole in the middle of the village. Kaelen, grey-haired with the goggles pushed up, sits on the edge by ten small lamps in a row and has just turned the head. Up over the edge climbs Vex, completely worn out, and inside his transparent green body shines the light of a small mining lamp. Elva, eight years old in her red jacket, stands beside him, sleepy, and holds up her lamp: the eleventh. Kaelen's face has just understood. Nobody else is there. Very quiet, warm light against blue night."),
    scene("FRUK1", "Frukost", "Sista bilden: ingen är död, alla är hemma.", [FOLK, ELVA, NOVA, V],
        "Morning light in a crowded kitchen in the village. A long table with pancakes, jam and mugs. Vex stands on a stool by the stove and flips a pancake high in the air, tongue out. Elva has jam all over her face and laughs, Nova has a pancake on her head, Kaelen just looks at Elva and has forgotten the coffee. Rust, Lye, Static and Splice squeeze together on the bench. A red jacket hangs on a hook. The happiest picture in the whole game."),
    sheet("LAMP1", "Gruvarbetarna", "De som är kvar där nere i Bottenlös. Varje lampa är en människa att hämta.", W, [FOLK, THINGS], 4, 3,
        "Twelve miners who have slept in the dark for a hundred years and have just been woken, one in every cell, whole figure, seen from the front. All ages and all sorts of people, old-fashioned work clothes, each with a lit lamp of their own and one funny thing that tells who they are.",
        ["an old woman with a canary cage", "a very tall man with a very small hat", "a young man with an accordion on the back", "a strong woman with a pickaxe and an apron", "two twins who share one coat and one lamp", "a man who still holds his cup of coffee", "a boy with ears that stick out and a slingshot", "a woman in a fine dress and rubber boots",
         "a man with a beard down to his knees", "a cook with a ladle and a pot on the head", "an old man asleep on his feet", "a woman with a wooden leg and a big smile"],
        "Same scale, same light, and the feet on the same height in every cell."),
    room("BOTTEN1", "Bottenlös", "Bakgrunden under Hjärtat, där kartan aldrig tar slut.", [DEEP],
        "Under the heart of the mountain: an endless dark blue nothing where broken pieces of the mine hang still in the air, stairs that lead nowhere, a door in its frame, a bed, a mine cart upside down, and far away many tiny warm lamps like stars. Beautiful, strange and a little lonely."),
]
tail = tail.replace('"festen.jpg"', '"mor.jpg": "material/bilder/akt4/MOR1.webp", "elva.jpg": "$ELVA", "djupet.jpg": "material/bilder/akt4/ROT1.webp", "fiender.jpg": "$FOES", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 5").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 8 pictures of act 4 (ROT1, MOR1, ELVA1 and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 8 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT5").replace("90 MB", "25 MB")
# On a plain ground, so that they are easy to see.
import os, tempfile
tmp = tempfile.mkdtemp()
def ground(files, out, cols):
    pics = [Image.open(f).convert("RGBA") for f in files]
    if len(pics) > 1: pics = [p.resize((500, round(p.height * 500 / p.width))) for p in pics]
    w = max(p.width for p in pics); h = max(p.height for p in pics); o = Image.new("RGBA", (w * cols, h * -(-len(pics) // cols)), (60, 66, 82, 255))
    for i, p in enumerate(pics): o.alpha_composite(p, (i % cols * w + (w - p.width) // 2, i // cols * h + (h - p.height) // 2))
    o.convert("RGB").save(f"{tmp}/{out}"); return f"{tmp}/{out}"
tail = tail.replace("$ELVA", ground(["material/bilder/akt4/ELVA1.webp"], "elva.png", 1)).replace("$FOES", ground([f"src/assets/art/world/en_{e}.webp" for e in ("beetle", "mimic", "puff", "crawler")], "fiender.png", 2))
exec(tail)
