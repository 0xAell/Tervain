// Serve and package the exact assets used by the two games from their source trees.
import { createReadStream, existsSync, readdirSync, readFileSync, statSync } from 'node:fs'
import { resolve, extname } from 'node:path'
import type { Plugin } from 'vite'

export function valeAssets(): Plugin {
  const files = new Map<string, string>()
  const types: Record<string, string> = {
    '.png': 'image/png', '.ttf': 'font/ttf', '.json': 'application/json', '.mp3': 'audio/mpeg',
    '.ogg': 'audio/ogg', '.m4a': 'audio/mp4', '.wav': 'audio/wav', '.html': 'text/html; charset=utf-8',
  }
  function include(base: string, path: string) {
    const absolute = resolve(base, path)
    if (statSync(absolute).isDirectory()) {
      for (const entry of readdirSync(absolute)) include(base, path + '/' + entry)
    } else {
      files.set(path, absolute)
    }
  }
  return {
    name: 'bellwether-vale-assets',
    configResolved({ root }) {
      const shared = resolve(root, '../public')
      for (const path of ['vale', 'valley', 'world-audio-licenses.html', 'assets/audio/vale', 'assets/audio/world/ford']) include(shared, path)
      for (const kind of ['mill', 'quarry']) for (const ext of ['ogg', 'm4a']) include(shared, 'assets/audio/world/loop-' + kind + '.' + ext)
      for (const path of ['audio', 'tervain-seal.png']) include(resolve(root, 'public'), path)
      files.set('licenses/tervain/LICENSE.txt', resolve(root, '../LICENSE'))
      files.set('licenses/tervain/LICENSE-SCOPE.md', resolve(root, '../LICENSE-SCOPE.md'))
      files.set('licenses/tervain/NOTICE.txt', resolve(root, '../NOTICE'))
      const localRapierLicense = resolve(root, 'node_modules/@dimforge/rapier3d-compat/LICENSE')
      files.set(
        'licenses/rapier.txt',
        existsSync(localRapierLicense)
          ? localRapierLicense
          : resolve(root, '../node_modules/@dimforge/rapier3d-compat/LICENSE'),
      )
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const url = req.url?.split('?', 1)[0] ?? ''
        const path = files.get(url.startsWith(server.config.base) ? url.slice(server.config.base.length) : '')
        if (!path || (req.method !== 'GET' && req.method !== 'HEAD')) return next()
        res.setHeader('Content-Type', types[extname(path)] ?? 'text/plain')
        if (req.method === 'HEAD') res.end()
        else createReadStream(path).on('error', next).pipe(res)
      })
    },
    generateBundle() {
      for (const [fileName, path] of files) this.emitFile({ type: 'asset', fileName, source: readFileSync(path) })
    },
  }
}
