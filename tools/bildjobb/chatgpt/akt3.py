"""The pictures that act 3 needs, in a package that explains itself: python3 tools/bildjobb/chatgpt/akt3.py <out.zip>  (from the root)."""
import re, sys, zipfile
from PIL import Image
sys.path.insert(0, "tools/bildjobb/chatgpt")
from bygg import CLEAR, NONE, STYLE, V, W, H, SCENE, jpg, scene, sheet

NOVA = ("nova.jpg", "Nova on the left: a glossy violet ball of jelly with a curl on top like a drop, big turquoise eyes, a small mouth, a pink light glowing in her belly, tiny stub hands and feet, thick dark outline. Copy her exactly and ignore the other two pictures.")
FOLK = ("folk.jpg", "the people of the village, whole and as portraits, from the left: Kaelen (grey ponytail, turquoise goggles, brown leather apron), Splice (bald, black coat, needles on his back), Rust (red bandana with a steel visor, brown apron, hammer), Static (black hair with a yellow streak, round glasses, headphones, yellow jacket) and Lye (white beard, yellow rain clothes, a big wrench). Copy their faces and clothes exactly.")
FORGE = ("smedjan.jpg", "a finished room from the game. Same way of painting, same light and same depth.")


def room(name, title, use, refs, text, size=W):
    head = f"FILE NAME: {name}.png\nSIZE: {size}\nATTACH THESE REFERENCES: {', '.join(r for r, _ in refs)}\nGRID: none, one whole picture.\n\n"
    body = "\n".join(f"Image {i + 1} is {what}" for i, (_, what) in enumerate(refs)) + f"\n\nOne empty room that fills the whole picture, as a background for a game. {text}\n\nNobody is in the picture: no people, no slimes, no faces. Seen straight from the front, level, with no tilt. The middle of the picture is calm and a little darker, because the game is drawn on top of it. All the detail and all the light is along the edges and in the background. Deep mine at night, lanterns with warm amber light against teal green shadow, small drops and dust in the air.\n\n{STYLE}\n\n{NONE}\n"
    return name, title, use, "1 bild", head + body, [r for r, _ in refs]


ORDERS = [
    sheet("NOVA1", "Nova i rörelse", "Nova följer med Vex och härmar allt han gör. Hon har bara ett ansikte i dag, ingen kropp som rör sig.", W, [NOVA], 4, 3,
        "Twelve pictures of the whole of Nova in motion, seen from the side and facing right. She has just learned to walk and is wildly enthusiastic. She changes shape like jelly: long when she is fast, flat when she lands.",
        ["standing, curious, leaning forward", "rolling to the right, stretched, the curl flying behind her", "crouched and pressed flat, about to jump, tongue out in concentration", "jumping up, long and thin, arms along her sides",
         "the second jump in the air: upside down, surprised, a ring of violet drops under her", "falling, arms and feet out, cheeks fluttering", "landing, as flat as a pancake, still smiling", "bumping into a wall with her cheek, one eye shut",
         "swinging on a rope of her own violet slime, delighted", "copying Vex: both hands on her hips and a serious face", "frightened, hiding behind her own hands", "asleep, curled up around the light in her belly"],
        "Same scale and same light in every cell. She faces right in all of them."),
    room("NOVA2", "Novas övningsbana", "Bakgrunden när Nova härmar Vex i kapitel 13.", [SCENE],
        "An abandoned playground deep down in a mine shaft: a rusty climbing frame, a slide made from half a mine cart, a swing of two chains and a plank, chalk drawings of suns and houses on the rock wall, and paper lanterns on a string. Two broad wooden ledges come in from the left and from the right at two thirds of the height, with a dark drop between them that glows faintly green far below."),
    room("ARK1", "Arkivet", "Bakgrunden till Personalakten, som i dag bara är ritad med kod.", [FORGE],
        "The personnel archive of a mine where nobody has worked for nine years: walls of small dark wooden drawers with brass handles and blank yellowed labels from floor to ceiling, a rolling ladder, a few drawers half open with papers spilling out, pneumatic brass tubes along the ceiling, one green glass banker's lamp to the left and a hanging amber lamp in the middle. The lowest quarter is the edge of a wide worn wooden counter seen from the front, empty."),
    scene("SMED1", "Äntligen", "Slutet på striden mot Vulkansmeden: han får äntligen sluta.", [("boss-smeden.jpg", "the volcano smith: a giant of black cracked rock with glowing lava in the cracks, a beard of fire, a furnace with bars in his chest and a leather apron. Copy the design exactly."), FOLK, V],
        "The giant smith is on his knees in his own forge and has let go of his hammer. Rust, the woman with the red bandana and the visor, stands on an anvil to reach and has put one hand on his enormous forehead. His eyes are closed and he smiles for the first time in nine years, the lava in his cracks is going out to a warm glow. Behind them are saw blades in stacks up to the ceiling, thousands of them. Vex sits on the hammer and wipes away a tear with a saw blade, which was not a good idea."),
    sheet("SERAF1", "Namnen som slår", "Prismaserafen läser upp dem som skrev under, och varje namn är en attack.", W, [("saker.jpg", "finished objects from the game. Use the same materials, thickness of line, light and amount of detail."), ("boss-serafen.jpg", "the crystal archivist who throws them. Use the colours of her crystal.")], 4, 2,
        "Eight things made of glowing cut crystal, all of them attacks in a boss fight. Each must be recognised in half a second, and look sharp and dangerous.",
        ["a long green shard of glass shaped like a scalpel, pointing right (Kaelen)", "a thin white needle with a red thread of light through the eye, pointing right (Splice)", "a heavy orange hammer head of crystal, falling, seen from the front (Rust)", "three yellow radio waves of crystal, one inside the other, moving right (Static)",
         "a blue green drop of oil with a sharp point and a wrench frozen inside it (Lye)", "a sheet of paper made of violet crystal with five small wax seals in five colours", "the same sheet, cracked right through", "a single white feather made of paper and crystal"],
        "Same scale and same light in every cell."),
    room("KRYPT1", "Kristallkryptan", "Bakgrunden i Kristallkryptan, där taket går att klättra i.", [SCENE],
        "A crypt of huge pale blue and violet crystals 2 050 metres down. The ceiling is the interesting part: a vault of thick crystal ribs with handholds worn smooth and old climbing irons hammered in between them, lit from the inside. Iron gates with bars stand half open along the back wall. In the middle of the back wall is a great round vault door of black steel with a dark hollow in the shape of a drop."),
    room("NATT1", "Sista natten", "Dansen på torget kvällen innan Vex går ner till Overseer.", [("festen.jpg", "the village of Randen at a party. Same square, same houses and the same hole in the middle, but nobody in it."), SCENE],
        "The village square at night after the party tables have been pushed aside: half-timbered houses with warm windows on both sides, strings of small lanterns and flags, a bonfire in an oil drum to the right, barrels, an anvil and a wooden stage made of doors in the middle. The great hole behind the square glows green. Snow like dust falls slowly. Warm, quiet, and it feels like the last evening of the summer holidays."),
    sheet("NATT2", "Orkestern", "De som spelar och dansar sista natten. Alla ska kunna röra sig i takt.", W, [FOLK, NOVA, V], 4, 2,
        "The village orchestra: eight whole figures, each caught in the middle of the beat, seen from the front. They have never rehearsed.",
        ["Rust striking an anvil with two small hammers, eyes shut, singing", "Lye blowing into a long bent water pipe like a tuba, cheeks like balloons", "Static playing an accordion made out of a radio, sparks at the edges", "Splice playing the violin on a bone saw, extremely serious",
         "Kaelen clapping, always half a beat late, embarrassed and happy", "Vex drumming on a barrel with two spoons, tongue out", "Nova jumping on a bellows that whistles, arms in the air", "a very old lady in a headscarf dancing with a broom"],
        "Same scale, same light, and the feet on the same height in every cell."),
    room("OVER1", "Maskinens hjärta", "Rummet där Vex möter Overseer-9 på 3 000 meter.", [("boss-overseer.jpg", "the great eye that lives here. Use its materials: dark red steel, black plates, purple glass and red light. Do not paint the eye itself.")],
        "The heart of the machine at the bottom of the mine: an enormous round hall of dark red steel and black plates. Hundreds of thick pistons and steel arms hold up the rock ceiling, which is cracked and heavy, and it is clear that they have done so for a very long time and are tired. Cables as thick as trees, purple glass tubes, small red lamps like a sleeping control room. In the middle hangs an empty round cradle of steel with an opening in the shape of an eye. Far down below the grating of the floor there is a faint warm golden light that does not belong here."),
]
REFS = {
    "vex.jpg": "tools/bildjobb/ref/vex.jpg", "saker.jpg": "tools/bildjobb/ref/saker.jpg", "nova.jpg": "tools/bildjobb/ref/nova.jpg", "folk.jpg": "tools/bildjobb/ref/folk.jpg",
    "smedjan.jpg": "src/assets/art/scenes/room-forge.webp", "kapitel.jpg": "src/assets/art/scenes/scene-lesson.webp", "festen.jpg": "src/assets/art/scenes/film-party.webp",
    "boss-smeden.jpg": "src/assets/art/world/bx_3.webp", "boss-serafen.jpg": "src/assets/art/world/bx_4.webp", "boss-overseer.jpg": "src/assets/art/world/bx_5.webp",
}

rows = []
with zipfile.ZipFile(sys.argv[1], "w", zipfile.ZIP_DEFLATED) as z:
    for i, (name, title, use, grid, text, refs) in enumerate(ORDERS, 1):
        missing = [r for r in refs if r not in REFS]
        assert not missing, (name, missing)
        z.writestr(f"prompts/{name}.txt", text)
        rows.append(f"| {i} | `{name}.png` | {re.search(r'SIZE: (\S+)', text).group(1)} | {grid.replace('1 bild', 'one whole picture')} | `prompts/{name}.txt` | {', '.join(refs)} |")
    for r, f in REFS.items():
        z.writestr(f"references/{r}", jpg(Image.open(f), 1200))
    z.writestr("START-HERE.md", f"""# START HERE. This is a job for you, ChatGPT

You are making {len(ORDERS)} pictures for act 3 of the painted 2D game ABYSSAL SLIME. Everything you need is in this zip. Your last 26 pictures were excellent and are already in the game. Do these in exactly the same way.

**This is a NEW job. It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on). Those are delivered and finished: do not make them or pack them again.** The only names that count now are the ones in the list below: NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1. None of them has ever been made.

## Make them

1. Take them one at a time. Begin with NATT1 and NATT2, and then from the top. One picture for each prompt file.
2. Read the whole prompt file in `prompts/`, and look at the reference pictures that it names in `references/`.
3. Follow the size, the number of cells and the order of the cells exactly. No text in the pictures.
4. Save the picture as PNG with exactly the name in the list, in full size, and with a transparent background where the prompt asks for one.
5. If you can only do a few at a time, do a few, say which ones are left, and go on when the person writes "continue".

## Deliver

1. Put the PNG files in `Abyssal-Slime-AKT3-DEL1.zip`, `-DEL2.zip` and so on, **at most 90 MB each**.
2. Only the names from the list. No folders, no older files.
3. Open every zip again before you hand it over, and list what is in it.
4. Say which ones are missing, if any.

## The list

| Nr | File name | Size | Grid | Prompt | References |
|---|---|---|---|---|---|
{chr(10).join(rows)}
""")
print(len(ORDERS), "bilder", [o[0] for o in ORDERS])
