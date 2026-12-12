// Builds a ready-to-upload Vercel deployment in .vercel/output (Vercel "Build Output API" v3):
//   static/        the built frontend (dist/)
//   functions/api  the Express API bundled into one file, so Vercel doesn't have to compile our TypeScript.
// Deploy with: npm run deploy   (runs this, then `vercel deploy --prebuilt --prod`).
import { build } from 'esbuild';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(import.meta.dirname, '..');
const out = path.join(root, '.vercel', 'output');
const dist = path.join(root, 'dist');
if (!fs.existsSync(path.join(dist, 'index.html'))) throw new Error('dist/ is missing: run `npm run build` first.');

fs.rmSync(out, { recursive: true, force: true });
fs.mkdirSync(out, { recursive: true });

// 1. Static frontend
fs.cpSync(dist, path.join(out, 'static'), { recursive: true });

// 2. API function: one ESM bundle. Express is CommonJS, so give the bundle a real `require`.
const fn = path.join(out, 'functions', 'api.func');
await build({
  entryPoints: [path.join(root, 'server', 'app.ts')],
  outfile: path.join(fn, 'index.mjs'),
  bundle: true,
  platform: 'node',
  format: 'esm',
  target: 'node22',
  minify: false,
  sourcemap: false,
  logLevel: 'warning',
  banner: { js: "import { createRequire as __cr } from 'node:module'; const require = __cr(import.meta.url);" },
});
fs.writeFileSync(path.join(fn, '.vc-config.json'), JSON.stringify({
  runtime: 'nodejs22.x',
  handler: 'index.mjs',
  launcherType: 'Nodejs',
  shouldAddHelpers: false, // Express parses bodies itself
  maxDuration: 120, // audio transcription can take 15-45 s
}, null, 2));

// 3. Routing: no-cache for the app shell and service worker, files first, then /api/* to the function.
const noCache = { 'cache-control': 'no-cache' };
fs.writeFileSync(path.join(out, 'config.json'), JSON.stringify({
  version: 3,
  routes: [
    { src: '^/(index\\.html)?$', headers: noCache, continue: true },
    { src: '^/sw\\.js$', headers: noCache, continue: true },
    { src: '^/assets/(.*)$', headers: { 'cache-control': 'public, max-age=31536000, immutable' }, continue: true },
    { src: '^/(.*)$', headers: { 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' }, continue: true },
    { handle: 'filesystem' },
    { src: '^/api(/.*)?$', dest: '/api' },
    { src: '^/(.*)$', dest: '/index.html' },
  ],
}, null, 2));

const kb = (f) => (fs.statSync(f).size / 1024).toFixed(0) + ' KB';
console.log(`Vercel output ready: static + api function (${kb(path.join(fn, 'index.mjs'))})`);
