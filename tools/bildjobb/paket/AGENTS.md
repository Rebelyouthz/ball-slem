# Picture package: instructions for the agent

You are helping the owner of a 2D game to paint the pictures that are still missing: {{bilder}} pictures and {{klipp}} film clips. Everything is already decided and described in this folder. Your job is to run it, look at every result with your own eyes, and have the bad ones made again. Speak Swedish with the owner, in short and simple sentences.

## Rules

1. Work only in this folder. Do not open, change or search any other folder on the computer, and above all never touch the game itself (a folder called `ball-slem-local` or `ball-slem`).
2. `nyckel.txt` holds the owner's private key to Google AI Studio. The script reads it by itself. Never open it, print it, repeat it in the chat, put it in a command or save it anywhere else.
3. Money: the script stops when everything together has cost 15 dollars. Raise the limit with `--max` only when the owner has said yes to a new amount.
4. Do not make film clips until the owner asks for them.
5. Do not change the orders in `jobb.js`. If a picture has to become different, use `--not "what must be different"`.
6. At most three tries for one picture. After that, move on and put it on the list for the owner.

## Files

| File | What it is |
| --- | --- |
| `START.html` | The page for the owner: all orders, texts to copy, finished pictures |
| `jobb.js` | All orders. It is large, so do not read it. Use `node kor.mjs visa ID` instead |
| `kor.mjs` | The script that makes the pictures. It needs Node 18 or newer and no packages |
| `ref/` | {{referenser}} reference pictures from the game. They decide the style and what everybody looks like |
| `ut/` | Finished pictures end up here, named after the order, and also `RAPPORT.md` |
| `skicka/` | Zip files to send back |

## The way to do it

1. Run `node kor.mjs`. It only shows how far everything has come and costs nothing. If Node is missing, help the owner to install it from https://nodejs.org.
2. Run `node kor.mjs prov`. It makes three test pictures for about 20 cents.
3. Open the three pictures from `ut/` and compare them with the reference pictures. Then stop, show them to the owner and ask if they look right.
4. When the owner has said yes, run one batch at a time: `node kor.mjs 1`, then `2`, and so on up to `11`. Everything can also be run in one go with `node kor.mjs bilder`. It takes a while, it can be stopped at any time, and the next run continues where the last one ended.
5. After each batch, read `ut/RAPPORT.md` and look at every picture in the batch. `node kor.mjs visa ID` prints what each one must show and a list of things to look for.
6. Make a bad one again with `node kor.mjs --om ID --not "..."`. Say what must be different in one clear English sentence, for example `--not "There must be exactly eleven drops, and the hand must wear a glove."` The old picture is kept in `ut/gammalt`.
7. If a sheet fails three times, make its cells one by one: `node kor.mjs ID --rutor`.
8. When everything is done, run `node kor.mjs packa`, tell the owner how many zip files there are in `skicka/`, and list the pictures you are unsure about.

A picture is good when all of this is true:

- The style is the same as in the reference pictures: painted, dark outline, thick shiny highlights.
- The characters look like themselves. Vex is a green dome of jelly with two big white eyes and loose hands. He has no arms, no legs and no nose.
- The number of things is right, and so is their order in the grid.
- Nothing is cut off, and nothing touches its neighbour in the grid.
- There is no text in the picture except the words the order asks for, and those are spelled correctly.

## The film

`node kor.mjs film` makes the {{film}} clips of the intro film, {{filmsek}} seconds in all, for about {{filmkostnad}} dollars. `node kor.mjs varelser` makes the {{varelser}} clips where creatures and effects move, for about {{varelsekostnad}} dollars. Both need the pictures first, and both need a yes from the owner. The owner may prefer to make the clips in Google Flow, where they are included in the subscription. In that case help by opening `START.html`, which has the text and the first and last picture of each clip.

Look at each clip from beginning to end. It must be one single shot, the faces must stay the same, and nobody may appear or disappear.

## If there is no key

Then you can use your own built-in picture tool (Nano Banana 3) instead. The result is smaller, there is a limit on how many you can make in a few hours, and each picture can have at most three references, which is why no order has more than three.

1. `node kor.mjs nasta 5` shows the next orders that can be made now.
2. `node kor.mjs visa ID` prints the text, the shape and the references in the right order. Give the tool exactly that text, exactly those files and that shape.
3. Save the picture as `ut/ID.png`. The name matters, because later orders use earlier pictures as references, and the game looks for the names.
4. If the background does not become transparent, use the text from `node kor.mjs visa ID --farg` instead. It asks for one flat colour, which is removed later.
5. When the limit is reached, write down where you stopped and tell the owner when you can continue.
