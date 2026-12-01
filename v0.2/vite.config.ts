// Tervain 0.2 publishes credits and reads its title version from the fork package.
import { defineConfig } from 'vite'
import { foundationLicenses } from './tools/foundation-licenses'
import pkg from './package.json'

export default defineConfig({
  base: './',
  plugins: [foundationLicenses()],
  define: { 'import.meta.env.VITE_GAME_VERSION': JSON.stringify(pkg.version) },
  build: { target: 'es2022', chunkSizeWarningLimit: 1200 },
})
