const NAMES = { new: 'Nybörjare', usual: 'Van spelare', skilled: 'Skicklig spelare', expert: 'Expert', diver: 'Bara nedåt' };
const mid = (a) => {
  const s = [...a].sort((x, y) => x - y);
  return s.length ? (s[(s.length - 1) >> 1] + s[s.length >> 1]) / 2 : 0;
};
const avg = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : 0);
const pct = (v) => `${Math.round(v * 100)}%`;

/** One table per kind of player: how far, how long, what it paid and what it bought. */
export function report(results, { kinds, dives, raw }) {
  for (const kind of kinds) {
    const logs = results.filter((r) => r.job.habits === kind).map((r) => r.log);
    console.log(`\n== ${NAMES[kind]} (${logs.length} karriärer, median) ==`);
    const rows = [];
    const steps = dives <= 12 ? [...Array(dives).keys()] : [0, 1, 2, 3, 4, 6, 8, 11, 14, 19, 24, 29, 34, 39, 49, 59, 79, 99].filter((n) => n < dives);
    let from = 0;
    for (const n of steps) {
      const span = logs.flatMap((l) => l.slice(from, n + 1));
      const now = logs.map((l) => l[n]);
      const home = (l) => Object.values(l.home).reduce((a, b) => ({ gold: a.gold + b.gold, shards: a.shards + b.shards }), { gold: 0, shards: 0 });
      const ends = {};
      for (const d of span) ends[d.end] = (ends[d.end] ?? 0) + 1;
      rows.push({
        dyk: from === n ? `${n + 1}` : `${from + 1}-${n + 1}`,
        djup: Math.round(mid(span.map((d) => d.depth))),
        bäst: Math.max(...span.map((d) => d.depth)),
        sek: Math.round(mid(span.map((d) => d.seconds))),
        nivå: +avg(span.map((d) => d.level)).toFixed(1),
        guld: Math.round(avg(span.map((d) => d.run.gold))),
        hemma: Math.round(avg(span.map((d) => home(d).gold))),
        skärvor: Math.round(avg(span.map((d) => d.run.shards + home(d).shards))),
        köp: +avg(span.map((d) => d.bought.length)).toFixed(1),
        kap: +avg(now.map((d) => d.story)).toFixed(1),
        gener: pct(avg(now.map((d) => d.owned.genes))),
        hus: pct(avg(now.map((d) => d.owned.houses))),
        implantat: pct(avg(now.map((d) => d.owned.implants))),
        arter: pct(avg(now.map((d) => d.owned.species))),
        slut: Object.entries(ends).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${pct(v / span.length)}`).join(', '),
      });
      from = n + 1;
    }
    console.table(rows);
    const first = (test) => {
      const at = logs.map((l) => l.findIndex(test) + 1);
      const ok = at.filter((x) => x > 0);
      return `${ok.length}/${logs.length}${ok.length ? ` (dyk ${mid(ok)})` : ''}`;
    };
    console.log('Första gången:', [240, 350, 800, 1350, 1950, 2550, 3000].map((m) => `${m} m ${first((d) => d.depth >= m)}`).join(' | '));
    console.log('Boss fälld:', [1, 2, 3, 4, 5, 6].map((b) => `${b}: ${first((d) => d.bosses >= b)}`).join(' | '));
    console.log('Kapitel klart:', [1, 2, 3, 4, 5, 6, 7, 8].map((k) => `${k}: ${first((d) => d.story >= k)}`).join(' | '));
    const src = {};
    for (const l of logs) for (const d of l) {
      src.dyk = (src.dyk ?? 0) + d.run.gold;
      for (const k in d.home) src[k] = (src[k] ?? 0) + d.home[k].gold;
    }
    const all = Object.values(src).reduce((a, b) => a + b, 0);
    console.log('Guld från:', Object.entries(src).map(([k, v]) => `${k} ${pct(v / all)}`).join(', '));
    if (raw) for (const d of logs[0]) console.log(d.dive, d.depth, `${d.seconds}s`, `nv${d.level}`, d.end, `+${d.run.gold}g`, d.bought.map((b) => b.label).join(' '), `kvar ${d.left.gold}g ${d.left.shards}s`);
  }
}
