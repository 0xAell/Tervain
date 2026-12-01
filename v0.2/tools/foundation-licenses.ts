import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, resolve } from 'node:path'
import type { Plugin } from 'vite'

// Keep the source register and its relative provenance links intact in the playable build.
const upstreamRecords = [
  'LICENSE',
  'NOTICE',
  'CREDITS.md',
  'docs/CODEX_ASSET_RESEARCH_2026-07-28.md',
  'docs/CODEX_ASSET_SHA256_2026-07-28.txt',
  'public/audio/PROVENANCE.md',
  'public/models/char/PROVENANCE.md',
  'public/models/env/PROVENANCE.md',
  'public/textures/fx/PROVENANCE.md',
]

export function foundationLicenses(): Plugin {
  const files = new Map<string, string>()
  return {
    name: 'tervain-foundation-licenses',
    configResolved({ root }) {
      for (const record of upstreamRecords) {
        files.set('licenses/hollowmere/' + record, resolve(root, record))
      }
      const threeEntry = createRequire(resolve(root, 'package.json')).resolve('three')
      files.set('licenses/three-MIT.txt', resolve(dirname(threeEntry), '../LICENSE'))
      files.set('licenses/index.html', resolve(root, 'tools/foundation-credits.html'))
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?', 1)[0] ?? ''
        const base = server.config.base
        const asset = files.get(url.startsWith(base) ? url.slice(base.length) : '')
        if (!asset || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
        res.setHeader('Content-Type', asset.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/plain; charset=utf-8')
        res.end(req.method === 'HEAD' ? undefined : readFileSync(asset))
      })
    },
    generateBundle() {
      for (const [fileName, sourcePath] of files) {
        this.emitFile({ type: 'asset', fileName, source: readFileSync(sourcePath) })
      }
    },
  }
}
