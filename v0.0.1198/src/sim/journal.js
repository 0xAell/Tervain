import { SAVE_KEY, readSave } from './game.js'

const PREF_KEY = 'tervain.tidebound.prefs'
export const slots = [1, 2, 3]
const slotKey = (n) => SAVE_KEY + '.folio-' + n

// Access to the storage property itself can throw in a private iframe.
// All writes are explicit. A failed write must never appear to have succeeded.
export class Journal {
  constructor(storage = () => globalThis.localStorage) {
    this.storage = storage
    this.unavailable = false
  }
  read(key) {
    try {
      return this.storage().getItem(key)
    } catch {
      this.unavailable = true
      return null
    }
  }
  write(key, value) {
    try {
      if (value === null) this.storage().removeItem(key)
      else this.storage().setItem(key, value)
      return true
    } catch {
      this.unavailable = true
      return false
    }
  }
  preferences() {
    let p
    try {
      p = JSON.parse(this.read(PREF_KEY))
    } catch {
      return {}
    }
    const out = {}
    if (['low', 'medium', 'high'].includes(p?.quality)) out.quality = p.quality
    for (const key of ['master', 'music', 'world']) {
      const v = p?.volumes?.[key]
      if (Number.isFinite(v) && v >= 0 && v <= 1) (out.volumes ||= {})[key] = v
    }
    return out
  }
  configure(prefs) {
    return this.write(PREF_KEY, JSON.stringify(prefs))
  }
  current(world) {
    const result = readSave(this.read(SAVE_KEY), world)
    if (result) return { save: result, recovered: false }
    const backup = readSave(this.read(SAVE_KEY + '.previous'), world)
    return { save: backup, recovered: !!backup }
  }
  store(game) {
    if (game.p.hp <= 0) return false
    const previous = this.read(SAVE_KEY)
    if (readSave(previous, game.world)) this.write(SAVE_KEY + '.previous', previous)
    return this.write(SAVE_KEY, game.serialize())
  }
  reset() {
    // Keep the three hand-written folios across restarts.
    return this.write(SAVE_KEY + '.previous', null) && this.write(SAVE_KEY, null)
  }
  bookmark(n, game) {
    return slots.includes(n) && game.p.hp > 0 && this.write(slotKey(n), game.serialize())
  }
  folio(n, world) {
    return slots.includes(n) ? readSave(this.read(slotKey(n)), world) : null
  }
  restore(n, world) {
    const saved = this.folio(n, world)
    return this.replace(saved, world)
  }
  replace(saved, world) {
    if (!saved) return false
    const text = JSON.stringify(saved)
    if (!readSave(text, world)) return false
    const previous = this.read(SAVE_KEY)
    if (readSave(previous, world) && !this.write(SAVE_KEY + '.previous', previous)) return false
    return this.write(SAVE_KEY, text)
  }
}

export function byline(s, world) {
  const p = s.player
  const port = s.onboard
    ? world.routeById[s.onboard.route].ships[s.onboard.ship].name
    : world.locate(p.x, p.z).town?.name || 'Travelling'
  return 'Day ' + (1 + Math.floor((s.t + 450) / 1440)) + ' · ' + port + ' · Level ' + p.level
}
