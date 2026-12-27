let ctx: AudioContext | null = null;
const takes = new Map<string, Promise<AudioBuffer>>();
let last = '';

/** One of the sounds of the game, never the same take twice in a row. Only ever called when somebody presses something. */
export function play(name: string, { gain = 0.5, rate = 1, n = 2 } = {}): void {
  ctx ??= new AudioContext();
  void ctx.resume();
  const all = Array.from({ length: n }, (_, i) => `${name}${i}`).filter((x) => n === 1 || x !== last);
  const file = (last = all[Math.floor(Math.random() * all.length)]);
  const to = ctx;
  let take = takes.get(file);
  if (!take) {
    take = fetch(new URL(`../audio/${file}.mp3`, location.href)).then((r) => r.arrayBuffer()).then((b) => to.decodeAudioData(b));
    takes.set(file, take);
  }
  take.then(
    (buffer) => {
      const from = to.createBufferSource();
      const level = to.createGain();
      from.buffer = buffer;
      from.playbackRate.value = rate * (0.94 + Math.random() * 0.12);
      level.gain.value = gain;
      from.connect(level).connect(to.destination);
      from.start();
    },
    () => takes.delete(file),
  );
}
