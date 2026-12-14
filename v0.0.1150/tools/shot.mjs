// Tervain runs these captures muted and can use an installed Chromium binary.
// In-engine look-QA + browser proof: serves the built game, captures canonical
// fixture screenshots, fails on console errors, and reports a headless fps probe.
// Usage: npm run shots   (expects `npm run build` output in dist/)
import { chromium } from 'playwright'
import { spawn } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { resolve, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const PORT = Number(process.env.SHOT_PORT || 4179)
const BASE = `http://127.0.0.1:${PORT}`
const NAV_TIMEOUT_MS = positiveTimeout('SHOT_NAV_TIMEOUT_MS', 90_000)
const ASSET_TIMEOUT_MS = positiveTimeout('SHOT_ASSET_TIMEOUT_MS', 180_000)
const PROBE_WARMUP_TICKS = 120
const PROBE_SAMPLE_MS = 12_000
const PROBE_MIN_TICKS = 60 // liveness floor (5 sim Hz), not a SwiftShader performance target
mkdirSync(resolve(root, 'shots'), { recursive: true })

function positiveTimeout(name, fallback) {
  const value = Number(process.env[name])
  return Number.isFinite(value) && value > 0 ? value : fallback
}

let serverLog = ''
let serverAnnouncedReady = false
const server = spawn(process.execPath, [
  resolve(root, 'node_modules/vite/bin/vite.js'),
  'preview', '--host', '127.0.0.1', '--port', String(PORT), '--strictPort',
], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'] })
const captureServerLog = (chunk) => {
  serverLog += String(chunk)
  if (serverLog.includes('Local:')) serverAnnouncedReady = true
}
server.stdout.on('data', captureServerLog)
server.stderr.on('data', captureServerLog)

const deadline = Date.now() + 15_000
let healthy = false
while (Date.now() < deadline) {
  if (server.exitCode !== null) {
    throw new Error(`preview exited early (${server.exitCode})\n${serverLog}`)
  }
  // A different project may already answer on PORT before this strict-port
  // child reports its bind failure. Only trust HTTP after our own Vite process
  // has announced that it is listening.
  if (!serverAnnouncedReady) {
    await new Promise((resolveWait) => setTimeout(resolveWait, 100))
    continue
  }
  try {
    const response = await fetch(BASE)
    if (response.ok) {
      healthy = true
      break
    }
  } catch {
    // Preview is still starting.
  }
  await new Promise((resolveWait) => setTimeout(resolveWait, 100))
}
if (!healthy) {
  server.kill()
  throw new Error(`preview server timeout\n${serverLog}`)
}

const SHOTS = [
  // The title is intentionally usable before the ~21MB avatar pack resolves.
  { name: '01-title', url: '/?nofps=1&mute=1', wait: 1800, ready: 'title' },
  { name: '02-start-plaza', url: '/?class=reaver&mute=1&save=qa&fresh=1', wait: 1500 },
  { name: '03-pocket1-combat', url: '/?class=reaver&fixture=p1&bot=1&mute=1&save=qa&fresh=1', wait: 6000 },
  { name: '04-pocket2-vessel', url: '/?class=vessel&fixture=p2&bot=1&mute=1&save=qa&fresh=1', wait: 6000 },
  { name: '05-boss', url: '/?class=reaver&fixture=boss&bot=1&mute=1&save=qa&fresh=1', wait: 4500 },
  { name: '06-boss-rush', url: '/?class=reaver&fixture=bossrush&mute=1&save=qa&fresh=1', wait: 350 },
  { name: '07-boss-p2', url: '/?class=vessel&fixture=bossp2&bot=1&mute=1&save=qa&fresh=1', wait: 4500 },
  { name: '08-victory', url: '/?class=reaver&fixture=victory&mute=1&save=qa&fresh=1', wait: 1500 },
  { name: '09-death', url: '/?class=reaver&fixture=death&mute=1&save=qa&fresh=1', wait: 1500 },
  { name: '10-ossuary', url: '/?class=reaver&fixture=z2&bot=1&mute=1&save=qa&fresh=1', wait: 6000 },
]

let browser = null
const errors = []

async function waitForShotReady(page, shot) {
  const isColdTitle = shot.ready === 'title'
  const timeout = isColdTitle ? NAV_TIMEOUT_MS : ASSET_TIMEOUT_MS
  const predicate = isColdTitle
    ? () => window.__hm?.mode === 'title'
    : () => window.__hmReady === true

  try {
    await page.waitForFunction(predicate, null, { timeout })
  } catch (cause) {
    const state = await page.evaluate(() => ({
      mode: window.__hm?.mode ?? null,
      assetsReady: window.__hmReady === true,
      hasRuntime: Boolean(window.__hm),
      visibility: document.visibilityState,
    })).catch(() => ({ unavailable: true }))
    throw new Error(
      `${shot.name} readiness timeout after ${timeout}ms; state=${JSON.stringify(state)}`,
      { cause },
    )
  }
}

try {
  browser = await chromium.launch({
    headless: true,
    executablePath: process.env.CHROME || undefined,
    args: ['--mute-audio'],
  })
  for (const s of SHOTS) {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
    page.on('pageerror', (e) => errors.push(`[${s.name}] pageerror: ${e.message}`))
    page.on('console', (m) => { if (m.type() === 'error') errors.push(`[${s.name}] console.error: ${m.text()}`) })
    console.log(`load: ${s.name}`)
    await page.goto(BASE + s.url, { waitUntil: 'load', timeout: NAV_TIMEOUT_MS })
    await waitForShotReady(page, s)
    await page.waitForTimeout(s.wait)
    await page.screenshot({ path: resolve(root, 'shots', `${s.name}.png`) })
    console.log(`shot: ${s.name}`)
    await page.close()
  }

  // fps + bot progression probe (headless swiftshader — regression signal only, NOT a product verdict)
  {
    const page = await browser.newPage({ viewport: { width: 1440, height: 810 } })
    page.on('pageerror', (e) => errors.push(`[probe] pageerror: ${e.message}`))
    await page.goto(`${BASE}/?class=reaver&bot=1&mute=1&save=qa&fresh=1`, {
      waitUntil: 'load',
      timeout: NAV_TIMEOUT_MS,
    })
    await waitForShotReady(page, { name: 'probe' })
    // Shader compilation on cold SwiftShader can stall the first frames even after GLBs
    // are parsed. Measure progression only after the live scene has demonstrably started,
    // while keeping a bounded warm-up timeout so a true startup hang still fails.
    // (Warmup + rate-after-warmup also makes the probe host-contention-immune — a fixed
    // sample window measured from readiness fails on load average alone.)
    const warmupStarted = Date.now()
    await page.waitForFunction(
      (ticks) => window.__hm?.mode === 'play' && (window.__hm.sim?.tick ?? 0) >= ticks,
      PROBE_WARMUP_TICKS,
      { timeout: ASSET_TIMEOUT_MS },
    )
    const warmupMs = Date.now() - warmupStarted
    const startTick = await page.evaluate(() => window.__hm.sim?.tick ?? 0)
    await page.waitForTimeout(PROBE_SAMPLE_MS)
    const probe = await page.evaluate(() => {
      const hm = window.__hm
      return { fps: Math.round(hm.fps), tick: hm.sim?.tick ?? 0, souls: hm.sim?.souls ?? 0, mode: hm.mode }
    })
    const advanced = probe.tick - startTick
    const simHz = advanced / (PROBE_SAMPLE_MS / 1000)
    console.log(
      `probe after warmup=${warmupMs}ms sample=${PROBE_SAMPLE_MS}ms: ` +
      `fps=${probe.fps} simHz=${simHz.toFixed(1)} tick=${probe.tick} (+${advanced}) ` +
      `souls=${probe.souls} mode=${probe.mode}`,
    )
    if (advanced < PROBE_MIN_TICKS) {
      errors.push(`[probe] sim advanced only ${advanced} ticks after warmup (total=${probe.tick})`)
    }
    await page.close()
  }
} finally {
  if (browser) await browser.close()
  server.kill()
}

if (errors.length) {
  console.error('\nFAIL — browser errors:')
  for (const e of errors) console.error('  ' + e)
  process.exitCode = 1
} else {
  console.log('\nOK — no console/page errors across all shots')
}
