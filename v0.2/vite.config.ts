// Tervain 0.2 publishes credits and reads its title version from the fork package.
import { defineConfig } from 'vite'
import { foundationLicenses } from './tools/foundation-licenses'
import { fileURLToPath } from 'node:url'
import { valeAssets } from './tools/vale-assets'
import pkg from './package.json'

export default defineConfig({
  base: './',
  publicDir: false,
  plugins: [foundationLicenses(), valeAssets()],
  resolve: { dedupe: ['@dimforge/rapier3d-compat'] },
  server: { fs: { allow: [fileURLToPath(new URL('.', import.meta.url)), fileURLToPath(new URL('../src/', import.meta.url))] } },
  define: { 'import.meta.env.VITE_GAME_VERSION': JSON.stringify(pkg.version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
