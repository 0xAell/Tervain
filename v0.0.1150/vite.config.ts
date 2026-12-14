// Tervain 0.0.1150 publishes credits and reads its title version from its package.json.
import { defineConfig } from 'vite'
import { foundationLicenses } from './tools/foundation-licenses.ts'
import { fileURLToPath } from 'node:url'
import { valeAssets } from './tools/vale-assets.ts'
import pkg from './package.json' with { type: 'json' }

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [foundationLicenses(), valeAssets()],
  resolve: { dedupe: ['@dimforge/rapier3d-compat'] },
  server: { fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../src/', import.meta.url))] } },
  define: { 'import.meta.env.VITE_GAME_VERSION': JSON.stringify(pkg.version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
