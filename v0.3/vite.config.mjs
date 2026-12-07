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
      transformIndexHtml() {
        const tags = [{ tag: 'style', children: ':root{' + theme + '}', injectTo: 'head-prepend' }];
        const revision = process.env.TERVAIN_SOURCE_REVISION;
        if (/^[0-9a-f]{40}$/.test(revision ?? ''))
          tags.push({ tag: 'meta', attrs: { name: 'tervain-source-revision', content: revision } });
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
        index: fileURLToPath(new URL('./index.html', import.meta.url)),
        wilderness: fileURLToPath(new URL('./wilderness.html', import.meta.url)),
      },
      output: { codeSplitting: { groups: [{ name: 'three', test: /node_modules[\\/]three[\\/]/ }] } },
    },
  },
});
