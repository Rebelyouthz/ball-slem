/**
 * How a picture order is written. A job in jobb/*.mjs only says what is in the picture;
 * everything that is the same for every picture (style, grid, background, references) is added here.
 */
export const STYLE =
  'Style: painted 2D game illustration exactly like the style board. Crisp dark outlines of varying weight, thick wet highlights, glowing depth inside everything made of gel, warm lantern orange against teal and emerald, a strong rim light, deep blacks that still hold detail. The humour is black and dry: everything is painted beautifully and completely seriously, which is why it is funny.';
export const THINGS =
  'Style: painted 2D game illustration exactly like the reference pictures. Crisp dark outline around every object, thick wet highlights, rich believable materials (worn steel, brass, old leather, cracked enamel, glossy gel), one soft key light from the upper left and a thin cool rim light on the right. Strong readable silhouette that still works when the object is only as big as a thumbnail.';
const CLOSE = 'No lettering, no logo, no watermark, no signature, no frame around the picture.';
const CLOSE_TEXT = 'No other lettering, no logo, no watermark, no signature, no frame around the picture.';

/** Reference pictures. `is` is the sentence the model reads; `sv` is what the person sees. */
export const REFS = {
  stil: { file: 'ref/stil.jpg', sv: 'Stilen', is: 'the style board, six finished paintings from the game. Take painting style, line quality, light and colours from it, not its content' },
  vex: { file: 'ref/vex.jpg', sv: 'Vex', is: 'Vex, the hero: a glossy emerald green dome of jelly with a thick black outline, two big white eyes with green irises, heavy black eyebrows and two loose mitten hands with three fingers and a thumb, no arms, no legs, no nose. Copy him exactly' },
  ettan: { file: 'ref/ettan.jpg', sv: 'Ettan', is: 'One, the hero before Vex: a tall pear shaped jelly creature standing on two stubby feet, stitched together with black thread, a bandage over one eye and a whistle around his neck. Copy him exactly' },
  ettanhel: { file: 'ref/ettan.jpg', sv: 'Ettan, fast hel', is: 'One as he looks today: pale, stitched together, with a bandage over one eye. Here he is shown in his glory days instead, so keep only his body shape, his two stubby feet and the whistle around his neck. In this picture he is alive and whole: deep glossy emerald green, big and proud with his chest out, two healthy eyes, no stitches and no bandage' },
  folk: { file: 'ref/folk.jpg', sv: 'Folket på Randen', is: 'the five villagers, whole figures above and their faces below. From left to right: Kaelen, the elderly doctor with silver ponytail, round brass goggles with teal lenses, black turtleneck and brown leather apron; Skarv, the thin bald surgeon with small round glasses, dressed in black, with thin steel instruments on his back; Rost, the blacksmith, a strong dark skinned woman with red hair, a steel welding visor on her forehead and a leather apron; Sprak, the young radio operator with black hair with a yellow streak, glasses, headphones and a yellow jacket; Lut, the old engineer with braided white beard, yellow oilskins and a huge wrench. Copy their faces and clothes exactly' },
  nova: { file: 'ref/nova.jpg', sv: 'Nova, Elva och Mor', is: 'three characters, from left to right: Nova, a violet drop of jelly with a pointed tip, big teal eyes and a glowing pink heart inside; Elva, a sleeping eight year old girl with brown curly hair and a rust red knitted sweater, holding a miner\'s lantern; Mother, an enormous calm green face made of flowing gel with old cogwheels and amber crystals stuck in it. Copy them exactly' },
  maskiner: { file: 'ref/maskiner.jpg', sv: 'Bossarna och Gripen', is: 'the machines of the mine, from left to right. Top row: the Drill Warden, a small rusty tracked drilling machine with a green glass dome; the Cryo Matriarch, a tall queen of ice; the Alchemist Colossus, a toad robot with a round glass belly full of green soup; the Volcano Smith, a giant of black rock and lava. Bottom row: the Prism Seraph, a violet crystal angel with a golden face; Overseer-9, twice, a riveted iron sphere with one red eye; and Gripper, the small yellow and black claw drone. Copy their design exactly' },
  fiender: { file: 'ref/fiender.jpg', sv: 'Fienderna', is: 'the small creatures and machines of the mine in six columns and four rows. Copy the design of the one I name exactly' },
  vapen: { file: 'ref/vapen.jpg', sv: 'Vapnen', is: 'the weapons and weapon parts the game already has, in four columns. The two top rows are the eight weapons, the rest are parts. Use the same materials, thickness of line and amount of detail' },
  saker: { file: 'ref/saker.jpg', sv: 'Sakerna', is: 'finished objects from the game. Use the same materials, thickness of line, light and amount of detail' },
  medaljer: { file: 'ref/medaljer.jpg', sv: 'Medaljerna', is: 'finished medals from the game: round enamel with a heavy gold rim, four rivets and a small painted scene that bursts a little over the edge. Make the new ones in exactly the same series' },
  kort: { file: 'ref/kort.jpg', sv: 'Korten', is: 'finished cards from the game. Make the new ones in exactly the same series: same mine in the background, same thick outlines, same energy. Only the colour of the hero has changed since then, see Vex' },
  dodar: { file: 'ref/dodar.jpg', sv: 'Dödarna', is: 'finished death pictures from the game. Make the new ones in exactly the same series: same creature, same size, same dry humour' },
  kistor: { file: 'ref/kistor.jpg', sv: 'Kistorna', is: 'the chests of the game, closed, in five columns and four rows. Copy the design of the one I name exactly' },
  hus: { file: 'ref/hus.jpg', sv: 'Husen', is: 'the houses of the village, seen straight from the side on a stone base. Make new buildings in exactly the same series' },
  figurer: { file: 'ref/figurer.jpg', sv: 'Figurdelar', is: 'body parts of the villagers, painted for a puppet that is moved by code. Make new ones in exactly the same way' },
  miner: { file: 'ref/miner.jpg', sv: 'Minarket', is: 'a finished sheet of sixteen expressions. Use the same grid, the same size in the cell and the same order of moods' },
  burken: { file: 'ref/burken.jpg', sv: 'Burken', is: 'the jam jar in the rubble' },
  lampor: { file: 'ref/lampor.jpg', sv: 'De elva lamporna', is: 'eleven people with lanterns on their way down to a ring of glowing drops' },
  vagnen: { file: 'ref/vagnen.jpg', sv: 'Vagnen', is: 'the mine cart ride. Copy the cart, the rails and the cavern' },
  ogat: { file: 'ref/ogat.jpg', sv: 'Ögat', is: 'the giant machine eye of Overseer-9 in the depth' },
  kliniken: { file: 'ref/kliniken.jpg', sv: 'Kliniken', is: 'the clinic. Copy the operating table, the lamps and the teal light' },
  salen: { file: 'ref/salen.jpg', sv: 'Gympasalen', is: 'the old gym hall of the school. Copy the wall bars, the windows, the floor and the light' },
  gatan: { file: 'ref/gatan.jpg', sv: 'Kvarnens gata', is: 'the sunken town with its half drowned timber houses and rusty listening trumpets' },
  trappan: { file: 'ref/trappan.jpg', sv: 'Skolans trappa', is: 'the steps of the school with the cloakroom behind them, and the village at night' },
  kon: { file: 'ref/kon.jpg', sv: 'Kön hos Mor', is: 'Mother with the sleeping girl in her arms, and in front of her the queue of everybody Vex has been' },
  uppat: { file: 'ref/uppat.jpg', sv: 'Vägen upp', is: 'the climb: Vex with a lantern inside him, helped by the bodies he has left behind' },
};

export const KEYS = {
  magenta: { hex: '#FF00FF', word: 'magenta', avoid: 'magenta, pink or violet' },
  gron: { hex: '#00FF00', word: 'green', avoid: 'bright pure green' },
  bla: { hex: '#0000FF', word: 'blue', avoid: 'pure blue' },
};

const clean = (s) => s.replace(/[ \t]*\n[ \t]*/g, ' ').replace(/ {2,}/g, ' ').trim();
const cap = (s) => s[0].toUpperCase() + s.slice(1);

/** `ut:F05a` as a reference means the finished picture of an earlier job. */
export function refLines(refs) {
  return refs
    .map((r, i) => {
      const [id, more] = Array.isArray(r) ? r : [r, ''];
      const what = id.startsWith('ut:') ? more : REFS[id].is + (more ? '. ' + more : '');
      return `Image ${i + 1} is ${what}.`;
    })
    .join('\n');
}
export const refId = (r) => (Array.isArray(r) ? r[0] : r);
export const refFile = (r) => {
  const id = refId(r);
  return id.startsWith('ut:') ? `ut/${id.slice(3)}.png` : REFS[id].file;
};

/** A whole painting that fills the frame. */
export function scene(id, name, refs, what, o = {}) {
  const close = o.text ? CLOSE_TEXT : CLOSE;
  const body = (extra) =>
    [refLines(refs), clean(what), extra && clean(extra), STYLE, close].filter(Boolean).join('\n\n');
  return {
    id, name, kind: 'bild', ratio: o.ratio ?? '16:9', size: o.size ?? '2K', refs, cut: false,
    prompt: body(o.wide), promptKey: body(o.wide),
    ...(o.tall ? { tall: body('Vertical picture, 9:16. ' + o.tall) } : {}),
    check: o.check ?? [], use: o.use,
  };
}

/** Change one thing in a finished picture. */
export function edit(id, name, refs, what, o = {}) {
  const text = [
    refLines(refs),
    'Edit image 1. ' + clean(what),
    'Keep everything else exactly the same: camera, framing, faces, light, colours, brushwork and every object that is not mentioned.',
  ].join('\n\n');
  return {
    id, name, kind: 'bild', ratio: o.ratio ?? '16:9', size: o.size ?? '2K', refs, cut: false,
    prompt: text, promptKey: text, ...(o.tall ? { tall: text, tallRefs: true } : {}), check: o.check ?? [], use: o.use,
  };
}

/** Lines of "name: description" */
export const cells = (text) =>
  text.trim().split('\n').map((l) => l.trim()).filter(Boolean).map((l) => {
    const at = l.indexOf(':');
    return [l.slice(0, at).trim(), l.slice(at + 1).trim()];
  });

const RATIO = { '1:1': 1, '4:3': 4 / 3, '3:4': 3 / 4, '3:2': 1.5, '2:3': 2 / 3, '16:9': 16 / 9, '9:16': 9 / 16, '5:4': 1.25, '4:5': 0.8, '21:9': 21 / 9, '4:1': 4, '1:4': 0.25, '8:1': 8 };

/**
 * A sheet of loose objects or finished small pictures.
 * o.key: background colour for tools without transparency. o.full: the cells are small paintings.
 */
export function sheet(id, name, refs, cols, rows, lead, list, o = {}) {
  const items = typeof list === 'string' ? cells(list) : list;
  const n = cols * rows;
  if (items.length !== n) throw new Error(`${id}: ${items.length} cells, the grid has ${n}`);
  const seen = new Set();
  for (const [k] of items) { if (seen.has(k)) throw new Error(`${id}: ${k} twice`); seen.add(k); }
  const ratio = o.ratio ?? (cols === rows ? '1:1' : cols * 3 === rows * 4 ? '4:3' : '16:9');
  if (!RATIO[ratio]) throw new Error(`${id}: ratio ${ratio}`);
  const key = KEYS[o.key ?? 'magenta'];
  if (!key) throw new Error(`${id}: key ${o.key}`);
  const by = [];
  for (let r = 0; r < rows; r++) {
    const row = o.rows ? `Row ${r + 1}, ${o.rows[r]}: ` : `Row ${r + 1}: `;
    by.push(row + items.slice(r * cols, r * cols + cols).map(([, t], c) => `(${r * cols + c + 1}) ${t}`).join('; ') + '.');
  }
  const grid = o.full
    ? `One sheet with a grid of exactly ${cols} columns and ${rows} rows: ${n} separate small paintings, all exactly the same size, each one filling its own cell to the edge. Straight, even, pure black gutters about two percent wide separate them, and there is no other border.`
    : `One sprite sheet with a grid of exactly ${cols} columns and ${rows} rows: ${n} separate pictures in cells of exactly the same size. Everything sits alone in the middle of its own cell with clear empty space on all four sides. Nothing touches or crosses into the next cell, nothing is cut off, and no grid lines are drawn.`;
  const same = o.same ?? (o.full ? '' : 'Same viewing angle, same scale and same light in every cell.');
  const style = o.full ? STYLE : THINGS;
  const clear = 'Isolated on a transparent background: zero white outline, zero outer glow, zero drop shadow, clean silhouette edges. Gel and glass may be partly see-through.';
  const flat = `The whole sheet has one flat, even, unlit background of pure ${key.word} (${key.hex}) from edge to edge, also between the pictures and inside every hole. No gradient, no floor, no shadow and no glow falls on it, no ${key.word} light is reflected in the objects, and nothing in the objects themselves is ${key.avoid}.`;
  const make = (bg) => [refLines(refs), grid + ' ' + clean(lead), by.join('\n'), [same, o.more && clean(o.more)].filter(Boolean).join(' '), style, bg, o.text ? CLOSE_TEXT : CLOSE].filter(Boolean).join('\n\n');
  // One cell at a time: head + the cell's own text + tail
  const head = refLines(refs) + '\n\n' + clean(o.one ?? lead) + ' This time only one single picture, large and in the middle: ';
  const tail = (bg) => ['.', style, bg, o.text ? CLOSE_TEXT : CLOSE].filter(Boolean).join('\n\n');
  return {
    id, name, kind: 'ark', ratio, size: o.size ?? '2K', refs, cols, rows, cut: !o.full, key: o.full ? undefined : key.hex,
    prompt: make(o.full ? '' : clear), promptKey: make(o.full ? '' : flat),
    cells: items, one: o.full ? [head, tail('')] : [head, tail(clear), tail(flat.replace('The whole sheet has', 'The picture has').replace(', also between the pictures and inside every hole', ', also inside every hole'))],
    check: [`${cols} kolumner och ${rows} rader, ${n} bilder`, ...(o.full ? ['raka svarta mellanrum'] : ['inget är avklippt och inget rör vid grannen']), ...(o.check ?? [])], use: o.use,
  };
}

/** A wide strip for the back of a level. */
export function strip(id, name, refs, what, o = {}) {
  return scene(id, name, refs, what + ' The left and right edge are calm and of the same brightness, so that the picture can continue on either side. The middle third of the height is quiet and a little darker, because the game is played in front of it.', { ratio: '21:9', ...o });
}

const HOLD = 'It is one continuous shot without cuts. It is a painting that moves, not live action and not 3D: the painted style, the outlines, the colours, the faces and the number of characters stay exactly as in the first picture from beginning to end.';
const HUSH = 'No dialogue, no speech, no singing, no music, no subtitles and no text on screen. Only quiet natural sound effects.';

/** A film clip. `end` is optional: the last frame. */
export function clip(id, name, sec, start, end, what, o = {}) {
  const lead = end
    ? 'Image 1 is the first frame and image 2 is the last frame of the clip.'
    : 'Image 1 is the first frame of the clip.';
  return {
    id, name, kind: 'film', ratio: o.ratio ?? '16:9', sec, res: o.res ?? '720p', start, ...(end ? { end } : {}),
    prompt: [lead, clean(what), HOLD, HUSH].join('\n\n'), ...(o.tall ? { tall: true } : {}), check: o.check ?? [], use: o.use, model: o.model ?? 'omni',
  };
}

/** A creature or an effect that moves on a flat background and becomes a sprite sheet. */
export function loop(id, name, sec, start, what, o = {}) {
  const black = o.on === 'svart';
  const key = KEYS[o.key ?? 'magenta'];
  const bg = black
    ? 'The background is pure black from edge to edge and stays pure black: no floor, no smoke that lingers, no camera movement.'
    : `The background is one flat, even, unlit ${key.word} (${key.hex}) from edge to edge and never changes: no floor, no shadow, no gradient, no light on it.`;
  const text = [
    start ? 'Image 1 is the first frame' + (o.once ? '.' : ', and the clip ends in exactly the same pose, so that it can be played in a loop.') : '',
    clean(what),
    bg + ' The camera is locked: no zoom, no pan, no shake. Everything stays inside the frame the whole time with space around it.',
    start ? 'Keep the painted style, the outline, the colours and the design exactly as in the first picture. One continuous shot without cuts.' : 'Painted 2D game effect with crisp shapes and strong contrast, like the best hand drawn effects animation. One continuous shot without cuts.',
    'No dialogue, no music, no text.',
  ].filter(Boolean).join('\n\n');
  return { id, name, kind: 'film', ratio: '16:9', sec, res: o.res ?? '720p', ...(start ? { start } : {}), ...(start && !o.once ? { end: start } : {}), ...(o.end ? { end: o.end } : {}), prompt: text, check: o.check ?? ['bakgrunden är lika hela tiden', 'inget åker ut ur bild'], use: o.use, model: o.model ?? 'omni' };
}

export const batch = (nr, id, name, why, jobs) => ({ nr, id, name, why, jobs });
export { cap };
