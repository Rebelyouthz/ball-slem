// Usage: npm run balance -- [dives] [careers] [--upright] [--mode=hard] [--only=new] [--noshop] [--gear=0.5] [--log] [--json]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const here = fileURLToPath(new URL('.', import.meta.url));

if (!isMainThread) {
  const vite = await createServer({ root: `${here}../..`, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
  const { career } = await vite.ssrLoadModule('/tools/balance/Campaign.ts');
  parentPort.on('message', (job) => {
    if (!job) return void vite.close().then(() => process.exit(0));
    parentPort.postMessage({ job, log: career(job) });
  });
  parentPort.postMessage('ready');
} else {
  const args = process.argv.slice(2);
  const nums = args.filter((a) => /^\d+$/.test(a)).map(Number);
  const flag = (n) => args.find((a) => a === `--${n}` || a.startsWith(`--${n}=`))?.split('=')[1] ?? args.includes(`--${n}`);
  const dives = nums[0] ?? 30;
  const careers = nums[1] ?? 6;
  const kinds = flag('only') ? [flag('only')] : ['new', 'usual', 'skilled'];
  const jobs = kinds.flatMap((habits) =>
    Array.from({ length: careers }, (_, i) => ({ habits, dives, seed: i + 1, upright: !!flag('upright'), difficulty: flag('mode') || 'standard', shop: !flag('noshop'), gear: +(flag('gear') || 0) }))
  );
  const results = await runAll(jobs);
  if (flag('json')) {
    // One line: how deep, and what ended it.
    const dives = results.flatMap((r) => r.log);
    const depths = dives.map((d) => d.depth).sort((a, b) => a - b);
    const at = (q) => depths[Math.min(depths.length - 1, Math.floor(q * depths.length))];
    const ends = {};
    for (const d of dives) ends[d.end] = (ends[d.end] ?? 0) + 1;
    const mean = (f) => Math.round(dives.reduce((n, d) => n + f(d), 0) / dives.length);
    console.log(`djup ${at(0.1)} / ${at(0.5)} / ${at(0.9)} | ${mean((d) => d.seconds)} s | nivå ${mean((d) => d.level)} | ${mean((d) => d.run.gold)} guld ${mean((d) => d.run.shards)} skärvor |`, JSON.stringify(ends));
    process.exit(0);
  }
  const { report } = await import('./report.mjs');
  report(results, { kinds, dives, careers, raw: !!flag('log') });
}

export async function runAll(jobs) {
  const queue = [...jobs];
  const out = [];
  await Promise.all(
    Array.from({ length: Math.min(availableParallelism(), jobs.length) }, () =>
      new Promise((done, fail) => {
        const w = new Worker(fileURLToPath(import.meta.url), { workerData });
        const next = () => w.postMessage(queue.shift() ?? null);
        w.on('message', (m) => {
          if (m !== 'ready') out.push(m);
          next();
        });
        w.on('error', fail);
        w.on('exit', done);
      })
    )
  );
  return out;
}
