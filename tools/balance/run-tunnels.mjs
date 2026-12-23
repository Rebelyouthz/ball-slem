// Usage: node tools/balance/run-tunnels.mjs [expert|skilled|usual|new] [tries] [depth] [mix|trace:<beat>:<seed>] [upright]
import { fileURLToPath } from 'node:url';
import { createServer } from 'vite';

const root = fileURLToPath(new URL('../..', import.meta.url));
const vite = await createServer({ root, server: { middlewareMode: true, hmr: false, ws: false, watch: null }, appType: 'custom', logLevel: 'error', optimizeDeps: { noDiscovery: true } });
const { main } = await vite.ssrLoadModule('/tools/balance/tunnels.ts');
main(process.argv.slice(2));
await vite.close();
process.exit(0);
