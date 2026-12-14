// Build a double-clickable copy of the same app and the same assets as the Pages build.
import { createHash } from 'node:crypto'
import { mkdir, readFile, rename, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { build } from 'vite'

const root = fileURLToPath(new URL('../', import.meta.url))
const out = path.resolve(process.argv[2] ?? path.join(root, 'dist', 'Play Tervain 0.0.1150.html'))
const result = await build({
  root,
  logLevel: 'warn',
  build: {
    write: false,
    modulePreload: false,
    rollupOptions: {
      input: path.join(root, 'src/main.ts'),
      output: { format: 'iife', inlineDynamicImports: true },
    },
  },
})
const files = (Array.isArray(result) ? result : [result]).flatMap((b) => b.output)
const entry = files.find((f) => f.type === 'chunk' && f.isEntry)
if (!entry || files.filter((f) => f.type === 'chunk').length !== 1) throw Error('The offline game needs one script.')

const mime = {
  '.png': 'image/png',
  '.ttf': 'font/ttf',
  '.json': 'application/json',
  '.mp3': 'audio/mpeg',
  '.m4a': 'audio/mp4',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav',
}
const archive = { 'licenses/index.html': '#offline-credits' }
const documents = new Map()
for (const file of files) {
  if (file.type !== 'asset') continue
  const bytes = Buffer.from(file.source)
  const type = mime[path.extname(file.fileName)]
  if (type) archive[file.fileName] = 'data:' + type + ';base64,' + bytes.toString('base64')
  else if (file.fileName.startsWith('licenses/') || /\.(html|md|txt)$/.test(file.fileName))
    documents.set(file.fileName, bytes.toString())
  else throw Error('Unexpected offline asset: ' + file.fileName)
}
const escape = (text) =>
  text.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;')
const foundation = documents.get('licenses/index.html')
const vale = documents.get('world-audio-licenses.html')
if (!foundation || !vale) throw Error('Distribution credits are missing.')
documents.delete('licenses/index.html')
documents.delete('world-audio-licenses.html')
const ids = new Map([...documents.keys()].sort().map((key, i) => [key, 'credit-record-' + i]))
const valeId = 'vale-recordings'
function creditLinks(html, folder) {
  return html
    .replace(/<a href="(?:\.\.\/|\.\/)">Return to Tervain<\/a>\.?/g, '')
    .replace(/href="([^"]+)"/g, (attribute, href) => {
      if (/^https?:\/\//.test(href)) return attribute
      const record = path.posix.normalize(path.posix.join(folder, href))
      const id = record === 'world-audio-licenses.html' ? valeId : ids.get(record)
      if (!id) throw Error('Unpacked credits link: ' + record)
      return 'href="#' + id + '" data-record="' + id + '"'
    })
}

const titleCredits = foundation.match(/<main>([\s\S]*?)<\/main>/i)?.[1]
const worldCredits = vale.match(/<h1[\s\S]*?(?=<\/body>|<\/html>)/i)?.[0]
if (!titleCredits || !worldCredits) throw Error('Unable to extract the distribution credits.')
const records = [...ids]
  .map(
    ([name, id]) =>
      '<details id="' +
      id +
      '"><summary>' +
      escape(name) +
      '</summary><pre>' +
      escape(documents.get(name)) +
      '</pre></details>',
  )
  .join('\n')

const credits = `<dialog id="offline-credits" aria-label="Tervain credits">
  <form method="dialog"><button>Return to game</button></form>
  ${creditLinks(titleCredits, 'licenses/')}
  <section id="${valeId}">${creditLinks(worldCredits, '')}</section>
  <h2>Licenses and source records</h2>${records}</dialog>
  <script>
  const creditsDialog = document.getElementById('offline-credits')
  document.addEventListener('click', event => {
    const link = event.target.closest?.('a')
    if (link?.getAttribute('href') === '#offline-credits') {
      event.preventDefault()
      creditsDialog.showModal()
    } else if (link?.dataset.record && creditsDialog.contains(link)) {
      event.preventDefault()
      const record = document.getElementById(link.dataset.record)
      if (record.tagName === 'DETAILS') record.open = true
      record.scrollIntoView({ block: 'start' })
    }
  })
  </script>`
const creditsStyle = `<style>
#offline-credits{width:min(46rem,90vw);max-height:84vh;box-sizing:border-box;overflow:auto;overscroll-behavior:contain;
  background:#182621;color:#e5ded0;border:1px solid #937955;padding:1.5rem 2rem;font:16px/1.6 Georgia,serif;touch-action:pan-y;user-select:text}
#offline-credits::backdrop{background:#0b1512e8}
#offline-credits h1,#offline-credits h2,#offline-credits p{letter-spacing:normal;line-height:1.4;margin:1rem 0 .4rem}
#offline-credits h1{font-size:1.8rem}#offline-credits h2{font-size:1.25rem}
#offline-credits a,#offline-credits summary{color:#edce8d}#offline-credits a:focus-visible,#offline-credits summary:focus-visible{outline:2px solid currentColor}
#offline-credits summary{cursor:pointer;overflow-wrap:anywhere}#offline-credits pre{font:13px/1.6 monospace;white-space:pre-wrap;overflow-wrap:anywhere}
#offline-credits form{position:sticky;top:0;background:#182621;padding:.3rem 0}#offline-credits button{width:auto;padding:.3rem .9rem}
</style>`

function asset(relative) {
  const value = archive[relative.replace(/^\.\//, '')]
  if (!value) throw Error('Unpacked HTML asset: ' + relative)
  return value
}
const template = await readFile(path.join(root, 'index.html'), 'utf8')
const scriptTag = '<script type="module" src="/src/main.ts"></script>'
if (!template.includes(scriptTag)) throw Error('Game entry script missing from index.html')
const html = template
  .replace(/((?:src|href)=")(\.\/[^"]+)"/g, (_, prefix, relative) => prefix + asset(relative) + '"')
  .replace(/url\((['"]?)(\.\/[^)'"]+)\1\)/g, (_, _quote, relative) => 'url("' + asset(relative) + '")')
  .replace('</head>', () => creditsStyle + '</head>')
  .replace(
    scriptTag,
    () =>
      credits +
      '\n<script>window.tervainFiles=' +
      JSON.stringify(archive) +
      '</script>\n<script>' +
      entry.code.replace(/<\/script/gi, '<\\/script') +
      '</script>',
  )

await mkdir(path.dirname(out), { recursive: true })
const temporary = out + '.' + process.pid + '.tmp'
await writeFile(temporary, html)
await rename(temporary, out)
console.log(
  `${Object.keys(archive).length - 1} media files, ${documents.size} license records. ${Buffer.byteLength(html)} bytes. SHA-256 ${createHash('sha256').update(html).digest('hex')}`,
)
