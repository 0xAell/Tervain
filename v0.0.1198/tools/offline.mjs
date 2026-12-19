// Pack this build into a single HTML file a player can open on a train.
// Include all font subsets, not only the ones loaded on the title screen.
import { readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { strict as assert } from 'node:assert'
const root = fileURLToPath(new URL('../dist/', import.meta.url))
const text = (path) => readFileSync(join(root, path), 'utf8')
const data = (path, type) => 'data:' + type + ';base64,' + readFileSync(join(root, path)).toString('base64')
let html = text('index.html')
const js = html.match(/<script type="module"[^>]* src="\.\/(assets\/[\w.-]+\.js)"><\/script>/g)
const styles = html.match(/<link rel="stylesheet"[^>]* href="\.\/(assets\/[\w.-]+\.css)">/g)
assert.equal(js?.length, 1, 'Pack exactly one script. Check the build for new chunks.')
assert.equal(styles?.length, 1, 'Pack exactly one stylesheet.')
const asset = (tag) => tag.match(/"(?:\.\/)(assets\/[\w.-]+)"/)[1]
const source = text(asset(js[0]))
assert.doesNotMatch(source, /<\/script[\s>]/i)
const css = text(asset(styles[0])).replace(
  /url\(\.\/([\w.-]+\.woff2)\)/g,
  (_, name) => 'url(' + data('assets/' + name, 'font/woff2') + ')',
)
assert.doesNotMatch(css, /url\((?!data:)|<\/style[\s>]/i)
const credit = ['credits.txt', '../../NOTICE', '../../LICENSE-SCOPE.md', '../../LICENSE'].map(text).join('\n\n')
const encoded = JSON.stringify(credit).replaceAll('<', '\\u003c')
const credits =
  'const credits=document.querySelector("#offline-credits");credits.href=URL.createObjectURL(new Blob([' +
  encoded +
  '],{type:"text/plain;charset=utf-8"}))'
html = html
  .replace(styles[0], () => '<style>' + css + '</style>')
  .replaceAll('./tide.svg', data('tide.svg', 'image/svg+xml'))
  .replace(
    'href="../showcase/">All editions',
    'href="https://0xaell.github.io/Tervain/showcase/" target="_blank" rel="noopener">Editions online',
  )
  .replace('href="credits.txt"', 'id="offline-credits"')
  .replace(js[0], () => '<script type="module">' + source + '\n</script>')
  .replace('</body>', () => '<script>' + credits + '</script></body>')
assert.ok(html.includes('id="offline-credits"'))
assert.doesNotMatch(html, /<(?:img|link|script) [^>]*(?:src|href)="(?!data:)/i)
const name = 'Tervain-The-Tidebound.html'
writeFileSync(join(root, name), html)
console.log(name, Buffer.byteLength(html), 'bytes including fonts, code and notices')
