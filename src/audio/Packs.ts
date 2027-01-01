/**
 * itch.io takes a thousand files and no more, and the voices alone are nearly that many. In the builds for itch they lie in
 * packs of a couple of dozen each, and `__PACKS__` says where every one begins. Everywhere else they are files of their own.
 */
export type PackIndex = Readonly<Record<string, readonly [pack: number, from: number, length: number]>>;

const packs = new Map<number, Promise<ArrayBuffer>>();
const KEPT = 6;

export async function sound(key: string, index: PackIndex | null = __PACKS__): Promise<ArrayBuffer> {
  const at = index?.[key];
  if (!at) return whole(`./audio/${key}.mp3`);
  const [n, from, length] = at;
  let pack = packs.get(n);
  if (pack) packs.delete(n);
  else pack = whole(`./audio/pack-${n}.bin`);
  // The ones asked for last stay. The oldest goes.
  packs.set(n, pack);
  pack.catch(() => packs.delete(n));
  if (packs.size > KEPT) packs.delete(packs.keys().next().value!);
  return (await pack).slice(from, from + length);
}

async function whole(url: string): Promise<ArrayBuffer> {
  const answer = await fetch(url);
  if (!answer.ok) throw new Error(`${answer.status} ${url}`);
  return answer.arrayBuffer();
}
