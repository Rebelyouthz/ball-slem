/** Kaelen's emergency relay. Ports run clockwise from north. No run RNG is consumed. */
const paths = [
  [0,1,2,5,4,3,6,7,8],
  [0,3,6,7,4,1,2,5,8],
  [0,1,4,3,6,7,8],
  [0,3,4,1,2,5,8],
];
const port = (d: number) => d === -3 ? 1 : d === 1 ? 2 : d === 3 ? 4 : 8;
const clockwise = (mask: number) => ((mask << 1) & 15) | (mask >> 3);

export class Beacon {
  readonly tiles: number[];
  private readonly solution: number[];
  private readonly path: number[];

  constructor(seed: number) {
    this.path = paths[seed % paths.length];
    this.solution = Array.from({length: 9}, (_, i) => {
      const k = this.path.indexOf(i);
      if (k < 0) return 3;
      return port((this.path[k - 1] ?? -1) - i) | port((this.path[k + 1] ?? 9) - i);
    });
    this.tiles = this.solution.map((m, i) => {
      if (i && (seed + i) % 3 === 0) return m;
      return (seed + i) % 2 ? clockwise(m) : clockwise(clockwise(clockwise(m)));
    });
  }

  get hint(): number {
    return this.path.find(i => this.tiles[i] !== this.solution[i]) ?? -1;
  }

  turn(i: number): void {
    if (Number.isInteger(i) && i >= 0 && i < 9) this.tiles[i] = clockwise(this.tiles[i]);
  }

  trace(): { live: Set<number>; done: boolean } {
    let i = 0, incoming = 8;
    const live = new Set<number>();
    while (!live.has(i) && (this.tiles[i] & incoming)) {
      live.add(i);
      const out = this.tiles[i] ^ incoming;
      if (out === 2 && i === 8) return {live, done: true};
      if ((out === 2 && i % 3 === 2) || (out === 8 && i % 3 === 0)) break;
      incoming = out === 1 ? 4 : out === 4 ? 1 : out === 2 ? 8 : 2;
      i += out === 1 ? -3 : out === 2 ? 1 : out === 4 ? 3 : -1;
    }
    return {live, done: false};
  }
}
