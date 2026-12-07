import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import art from './art/vale.json' with { type: 'json' };

const hud = Object.fromEntries(
  ['ink', 'paper', 'gold', 'danger'].map((k) => [k, art.environment[k]]),
);
hud.pine = art.swatches.LeafPine.color;
hud.linen = art.swatches.Linen.color;
const theme = Object.entries(hud)
  .map(([k, v]) => `--${k}:${v}`)
  .join(';');
export default defineConfig({
  base: './',
  publicDir: '.runtime/site',
  plugins: [
    {
      name: 'vale-colors',
      transformIndexHtml(_, context) {
        const tags = [{ tag: 'style', children: ':root{' + theme + '}', injectTo: 'head-prepend' }];
        const revision = process.env.TERVAIN_SOURCE_REVISION ?? process.env.GITHUB_SHA;
        if (context.path.endsWith('/solo.html') && /^[0-9a-f]{7,40}$/.test(revision ?? ''))
          tags.push({ tag: 'meta', attrs: { name: 'tervain-source-revision', content: revision }, injectTo: 'head' });
        return tags;
      },
    },
  ],
  build: {
    target: 'es2022',
    chunkSizeWarningLimit: 750,
    // A material edit can reuse the browser's cached graphics engine.
    rolldownOptions: {
      input: {
        crossing: fileURLToPath(new URL('./index.html', import.meta.url)),
        solo: fileURLToPath(new URL('./solo.html', import.meta.url)),
      },
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
  },
});
