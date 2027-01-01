"""The pictures that act 4 and the endless fall need: python3 tools/bildjobb/chatgpt/akt4.py <out.zip>  (from the root). Uses the package maker of act 3."""
import sys
sys.path.insert(0, "tools/bildjobb/chatgpt")
src = open("tools/bildjobb/chatgpt/akt3.py").read()
head, rest = src.split("ORDERS = [", 1)
tail = rest[rest.index("REFS = {"):]
exec(head)
MOTHER = ("mor.jpg", "Mother, an enormous gentle woman of green slime who fills a whole cave, with hands like boats. Copy her face, her colour and her glow exactly.")
GRIP = ("gripen.jpg", "Gripen: a small round drone with yellow and black stripes, claws, and a red eye. Copy it exactly.")
DEEP = ("djupet.jpg", "a finished scene from the deepest part of the game. Same way of painting, same light and same depth.")
THINGS = ("saker.jpg", "finished objects from the game. Use the same materials, thickness of line, light and level of detail.")
ORDERS = [
    room("ROT1", "Rotvalvet", "Bakgrunden 3 350 meter ner, där kartan tar slut och det enda ljuset är Vex eget.", [DEEP],
        "A vault of gigantic tree roots under the bottom of a mine, 3 350 metres down, where no map reaches. The roots are as thick as houses and grow through old brick and broken rails. No lamps at all: only tiny golden seeds that glow between the roots like fireflies, and pale green light from below. Nearly black in the middle and at the bottom."),
    room("BRUNN1", "Sångbrunnen", "Bakgrunden 3 850 meter ner, där någon nynnar.", [DEEP],
        "A round well of wet stone, as big as a cathedral, seen from inside and straight on. Rings of blue green light spread over still black water at the bottom, as if the water listened. Stone organ pipes and hanging bells made of dripstone line the walls, and thin threads of green slime hang between them like the strings of a harp."),
    scene("SIGN1", "Underskrifterna", "Byn får veta att det som har knackat i nio år är ett barn.", [FOLK, GRIP],
        "Night in a small room in the village. Everybody stands around a table with one lamp over it, and on it lies a yellowed order with five names. Kaelen, the grey-haired one with the goggles pushed up, holds a pen and has just crossed out the first name, with tears on the cheeks. Static has taken off the headphones and holds them against the chest. Rust hides her face, Lye looks at the floor, Splice stands by the window with their back turned. Gripen, the small drone, sits on the table and shines a beam of light with small green dots in it: three dots, and then two. Nobody is angry. It is very quiet."),
    scene("MOR1", "Den elfte droppen", "Mor visar vem som har legat på den elfte droppens plats.", [MOTHER, V],
        "Deep in a warm green cave Mother holds her enormous cupped hands in front of her, like a cradle. In them sleeps a girl who is eight years old, with a red knitted jacket and one small lamp that still burns. Mother looks down at her, tender and ashamed. Ten golden drops hang in a ring in the air, and one place in the ring is empty. Vex, tiny, stands on the edge of one of the fingers and looks at the girl with big wet eyes. The most beautiful picture in the whole game."),
    sheet("ELVA1", "Elva", "Kaelens dotter, åtta år. Hon har sovit i nio år och är väldigt vaken nu.", W, [FOLK], 4, 3,
        "Twelve pictures of Elva, Kaelen's daughter, eight years old: short messy brown hair, a gap between the front teeth, freckles, a red knitted jacket that is too big, brown trousers, rubber boots and a small mining lamp on a leather strap. Brave, curious and funny. Whole figure in every cell.",
        ["asleep, curled up around her lamp", "just awake, rubbing one eye", "standing and looking up, amazed", "holding up the lamp in front of her, a little scared", "laughing with her whole face", "running to the right, the lamp swinging",
         "sitting on something that is not drawn, legs dangling, talking", "arms crossed, angry", "pointing to the right, very sure of herself", "hugging something round that is not drawn, eyes shut", "knocking on something with her knuckles, listening", "waving goodbye with both hands"],
        "Same girl, same scale and same light in every cell."),
    sheet("SEGEL1", "Hinnsegel och pulshopp", "Vex två sista rörelser: segla på sin egen hinna, och hoppa i takt med ett hjärta.", W, [V], 4, 2,
        "Eight pictures of Vex using his last two moves, seen from the side and facing right.",
        ["stretching out his own skin like a sail between both hands, just starting to glide", "gliding, flat and wide like a flying squirrel, delighted", "gliding, tilted down, going very fast, cheeks fluttering", "gliding, tilted up and almost stopping, worried",
         "the sail folding up as he lands, a little tangled in himself", "crouched on a floor that glows, waiting for the beat, one ring of green light around him", "shooting straight up out of three rings of green light, triumphant", "having jumped at the wrong moment: a sad little puff and a flat face"],
        "Same scale and same light in every cell."),
    room("FALL1", "Fritt fall", "Bakgrunden till det ändlösa läget: rakt ner, så fort och så snyggt som möjligt.", [DEEP],
        "Looking straight down into an endless round mine shaft that never ends. Ring after ring of rusty steel, broken stairs, chains and lamps gets smaller towards a point of green light in the very middle. Speed: sparks and drops have become streaks that all point towards the middle. Darker and calmer around the middle."),
    sheet("FALL2", "Märken för fritt fall", "Det man får i det ändlösa läget.", W, [THINGS], 4, 2,
        "Eight round medals of black iron and gold with a painted picture in relief in the middle. No letters and no numbers on them.",
        ["a slime ball falling head first, with a trail", "two crossed pistols, one gold and one silver", "a bullet that passes right beside a slime ball that bends backwards", "a stopwatch with wings", "a circular saw with a bite taken out of it", "a slime ball upside down with a crown", "a skull made of green jelly with a party hat", "a hole that goes all the way through the medal"],
        "Same size, same rim and same light in every cell."),
]
tail = tail.replace('REFS = {', 'REFS = {\n    "mor.jpg": "src/assets/art/scenes/story-h23.webp", "gripen.jpg": "src/assets/art/world/en_gripen.webp", "djupet.jpg": "src/assets/art/scenes/story-h18.webp",', 1)
tail = tail.replace("NOVA1, NOVA2, ARK1, SMED1, SERAF1, KRYPT1, NATT1, NATT2 and OVER1", "ROT1, BRUNN1, SIGN1, MOR1, ELVA1, SEGEL1, FALL1 and FALL2").replace("9 pictures", "8 pictures").replace("act 3", "act 4").replace("It is not the 26 pictures (V01, BOSS1-6, E01, SLUT1-6, P01 and so on)", "It is not the 9 pictures of act 3 (NATT1, NOVA1 and so on), and not the 26 before them").replace("Your last 26 pictures", "Your last 9 pictures").replace("Begin with NATT1 and NATT2, and then from the top.", "Begin at the top.")
tail = tail.replace("AKT3", "AKT4").replace("90 MB", "25 MB")
exec(tail)
