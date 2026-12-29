"""The pictures for the workshop, the relics, the new enemies and the village after the end: python3 tools/bildjobb/chatgpt/akt6.py <out.zip>  (from the root). Uses the package maker of act 3."""
import sys
sys.path.insert(0, "tools/bildjobb/chatgpt")
src = open("tools/bildjobb/chatgpt/akt3.py").read()
head, rest = src.split("ORDERS = [", 1)
tail = rest[rest.index("REFS = {"):]
exec(head)
MOTHER = ("mor.jpg", "your own finished picture of Mother, an enormous gentle woman of green slime, with Elva asleep in her hands. Copy her face, her colour, her glow and the girl exactly.")
PARTS = ("delar.jpg", "twelve finished weapon parts from the game. Same materials, thickness of line, light, angle and level of detail.")
RELICS = ("reliker.jpg", "finished relics from the game. Same materials, thickness of line, light and level of detail.")
NEWFOES = ("nya-fiender.jpg", "your own eight finished enemies, in the same order as the cells below. Copy every one of them exactly: shape, colours, size and outline. Only the pose changes.")
MINERS = ("gruvarbetare.jpg", "your own finished miners. Same way of painting, same proportions, same light, same warm lamps.")
HOME = ("frukosten.jpg", "your own finished picture of the last breakfast. Copy the people exactly.")
ORDERS = [
    sheet("DEL1", "Nya vapendelar 1", "Delar till verkstan: pipor, ammo och kolvar.", W, [PARTS], 4, 3,
        "Twelve parts for a homemade gun, one in every cell, seen from the side. Built of scrap, brass and old household things. Funny ideas, but painted as real, heavy objects.",
        ["a gun barrel made of the slide of a trombone", "a barrel that splits into three like a car manifold", "a barrel that points both ways at once", "a barrel shaped like a corkscrew",
         "a cartridge of pale blue ice with frost smoke", "a cartridge with a tiny lightning bolt trapped in glass", "a cartridge that is a cracked spotted egg with one eye looking out", "a roll of old gold coins pressed into a cartridge",
         "a gun stock with four small skateboard wheels", "a gun stock with a small folded parachute strapped on", "a gun stock that is a heavy wooden club with a nail", "a third hand of green slime on a brass arm holding a trigger"],
        "Same scale, same light and the same angle in every cell."),
    sheet("DEL2", "Nya vapendelar 2", "Sikten och magasin.", W, [PARTS], 4, 3,
        "Twelve parts for a homemade gun, one in every cell, seen from the side. The first eight are sights that sit on top of a gun, the last four are magazines.",
        ["a sight with one glowing red dot", "a long old brass telescope", "a sight made of a small x-ray screen with a tiny skeleton hand on it", "a sight made of a carpenter's folding ruler and a mirror",
         "a sight with a small bronze skull whose eyes glow", "a sight made of an old breathing mask with a dial", "a sight with two lenses that point in different directions", "a sight that is a glass eye in a brass socket, looking at you",
         "a big round drum magazine", "a spring-loaded quick loader with six rounds", "a magazine with small brass wings", "a magazine hanging in a piece of green slime rope"],
        "Same scale, same light and the same angle in every cell."),
    sheet("DEL3", "Nya vapendelar 3", "De sista magasinen och berlockerna som hänger på vapnet.", W, [PARTS], 4, 3,
        "Twelve small things, one in every cell. The first four are magazines, the last eight are charms that hang in a short chain from a gun.",
        ["a magazine with one single enormous bullet", "a magazine wrapped in bandages with a red heart that beats", "a tiny emergency pistol folded into a magazine", "a dented bucket that is used as a magazine, dark and without a bottom",
         "a worn rabbit's foot with a small sad face drawn on it", "a tiny green slime ball in a chain, waving", "a small brass bell", "an old dog tag with the number 1 stamped in it",
         "a price tag with a blank field", "a snow globe with a tiny mine in it", "a milk tooth in a silver cap", "a very small burial urn with smoke coming out"],
        "Same scale, same light in every cell."),
    sheet("RELIK1", "Nya reliker", "Femton konstiga saker att hitta, och en riktigt tänd gruvlampa.", W, [RELICS], 4, 4,
        "Sixteen strange finds from an abandoned mine, one in every cell. Black humour, but beautiful objects that one wants to own.",
        ["a big green tooth on a velvet cushion", "the dented lid of a jam jar", "a large red button on a rusty box", "a half full thermos flask with steam",
         "a pocket stopwatch without hands", "an old brass adding machine, small", "a pair of surgical scissors, very worn, with a stitch still in them", "a safety manual somebody has eaten half of",
         "a cracked Christmas tree bauble", "an upper set of false teeth", "a lower set of false teeth", "an empty jam jar with one green drop in it",
         "a door handle with a piece of door still on it", "a mining lamp with the number 23 stamped in the brass, unlit", "a small flower that grows out of a lump of green slime", "a lit brass mining lamp with a strong warm flame, the light spilling out"],
        "Same scale, same light in every cell."),
    sheet("SLAG1", "Fiendernas anfall", "Samma åtta fiender, mitt i anfallet.", W, [NEWFOES], 4, 2,
        "The same eight enemies in the middle of their attack, one in every cell, seen from the side and facing right. Exaggerated, elastic and funny poses.",
        ["the rubber stamp in mid-jump, stretched out, about to slam down", "the glass frog with its throat swollen enormously and the mouth wide open, spitting", "the bat with the scissor legs snapping shut", "the little bookkeeper sprinting with coins flying out of the sack",
         "the librarian of dust with the mouth wide open, hushing with all the power it has", "the floor slab reared up on its hind edge with all the teeth showing", "the glove copy of a slime ball firing the pistol, recoil throwing it backwards, the seams splitting", "the worm with the drill spinning and sparks around it, straight at you"],
        "Same scale as in the picture that comes along, same light, and the feet on the same height for those who stand."),
    sheet("SLAG2", "Fiendernas skräck", "Samma åtta fiender när de får stryk.", W, [NEWFOES], 4, 2,
        "The same eight enemies the moment they are hit or realise that they have lost, one in every cell, seen from the side and facing right. Painfully funny.",
        ["the rubber stamp bent double with ink running out", "the glass frog with cracks all over and crossed eyes", "the bat with its scissor legs tangled in a knot", "the bookkeeper crumpled like a paper ball, with one eye looking out",
         "the librarian blown apart into a cloud of dust, only the shocked face left", "the floor slab snapped in the middle, tongue out", "the glove copy turned halfway inside out, buttons hanging in threads", "the worm with the drill bent into a corkscrew and stars around its head"],
        "Same scale as in the picture that comes along and same light."),
    sheet("LAMP2", "Fler gruvarbetare", "De tio som är kvar i Bottenlös, och två lampor.", W, [MINERS], 4, 3,
        "Ten more miners who have just been woken after a hundred years in the dark, one in every cell, whole figure, seen from the front, and in the last two cells only a lamp. All ages and all sorts of people, old-fashioned work clothes, each with a lit lamp and one funny thing that tells who they are.",
        ["a woman surveyor with a measuring tape far too long, tangled round her", "a stout cook with rolling pin and one single bun on a plate", "an old woman who knows things, with a crystal ball that is a light bulb", "a woman with a bandaged head who carries a stretcher under the arm",
         "a woman with a pipe, asleep standing up", "a stern foreman with a cap in his hands, terribly ashamed", "a woman carpenter with a spirit level, looking critically at something crooked", "a nurse with a bucket and a scrubbing brush, not amused",
         "a man holding a very old unopened letter, hopeful", "nobody: only an empty coat, a hat and a pair of boots that stand by themselves with a lamp", "only a mining lamp, unlit and dusty", "the same mining lamp, lit"],
        "Same scale, same light, and the feet on the same height in every cell."),
    sheet("KORT1", "Tolv nya kort", "Bilder till de nya korten man väljer mellan i dyket.", W, [V, RELICS], 4, 3,
        "Twelve small emblems with one clear idea each, one in every cell. Vex is the green slime ball in the picture that comes along.",
        ["Vex sliding on his belly on a streak of slime", "Vex spinning so fast that he has become a spiral", "an old taxi meter full of plasma", "three flat stone monsters that fall against each other like dominoes",
         "a green slime fist with purple bruises and five small stripes beside it", "the lid of a treasure chest flying through the air, spinning", "a glowing hot dog in the barrel of a gun", "a coin with one laughing and one crying face",
         "a receipt with a bullet hole", "a see-through green stomach with a red heart floating in it", "a sandwich with muscles", "a small stupid lump of slime on a leash carrying a coin"],
        "Same scale, same light in every cell. Strong silhouettes that work very small."),
    scene("TRAD1", "Lampträdet", "Randen när alla gruvarbetare har kommit hem.", [HOME, MINERS, V],
        "Evening on the little square of the village by the edge of the great hole. In the middle stands an old crooked tree, and in its branches hang more than thirty lit mining lamps. Below it dance miners in hundred-year-old clothes together with the people of the village, arm in arm. Elva sits on the shoulders of Kaelen and hangs up the last lamp. Vex is being thrown up in the air by the crowd, with the tongue out. Snow of small green sparks. Warm, moving and a little silly."),
    scene("DROM1", "Det Mor drömmer om", "Den hemliga bilden för den som har hittat allt.", [MOTHER, V],
        "The dream of Mother: she lies asleep as a green mountain landscape under a sky of stars that are drops of slime. On her cheek sit Elva, Nova the small purple slime and Vex side by side with their backs to us and look at a sunrise that is seen for the first time from inside the earth. Eleven small lamps are set out in a ring round them. Enormous, still and beautiful."),
]
tail = tail.replace('"festen.jpg"', '"mor.jpg": "material/bilder/akt4/MOR1.webp", "frukosten.jpg": "material/bilder/akt5/FRUK1.webp", "delar.jpg": "$PARTS", "reliker.jpg": "$RELICS", "nya-fiender.jpg": "$FOES", "gruvarbetare.jpg": "$MINERS", "festen.jpg"', 1)
names = [o[0] for o in ORDERS]
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", ", ".join(names[:-1]) + " and " + names[-1]).replace("act 3", "act 6").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 10 pictures of act 5 (FOES1, VAPEN1, ELVA2 and so on), and not the ones before them").replace("Your last 26 pictures", "Your last 10 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.").replace("AKT3", "AKT6").replace("90 MB", "25 MB")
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
tail = tail.replace("$FOES", ground([f"{D}{m}.webp" for m in "stamp frog scissor clerk hush floor fake worm".split()], "fiender.png", 4)).replace("$MINERS", ground([f"{I}miner_{n}.webp" for n in (0, 2, 5, 9)], "miners.png", 4))
exec(tail)
