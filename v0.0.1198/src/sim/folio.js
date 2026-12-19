// A portable journey includes game state only. Preferences and the three
// manual bookmarks stay in the browser that owns them.
import { ATTRS, SKILLS, readSave } from './game.js'
import { cargoCapacity } from './posts.js'
import { marketRule } from './letters.js'
import { CREW, HOUSES, VERSES } from '../data/houses.js'

export const JOURNEY_LIMIT = 1024 * 1024
const edition = 'tervain.tidebound'
const count = (n) => Number.isSafeInteger(n) && n >= 0 && n <= 1e9
const timestamp = (v) => Number.isFinite(v) && v >= 0 && v <= 1e10
const flag = (v) => v === true
const table = (obj, valid) =>
  obj &&
  typeof obj === 'object' &&
  !Array.isArray(obj) &&
  Object.entries(obj).every(([id, value]) => valid(value, id))
const known = (ids, check) => (val, id) => Object.hasOwn(ids, id) && check(val, id)

export function writeJourney(game) {
  if (game.p.hp <= 0) return null
  return JSON.stringify({ edition, journey: game.s })
}

// Local saves are parsed by the regular reader. Files from another browser
// must also use known equipment, current map bounds and the game's own verse
// text. Nothing here touches the rolling save, even on a successful preview.
export function readJourney(text, world) {
  if (typeof text !== 'string' || text.length > JOURNEY_LIMIT) return null
  try {
    const file = JSON.parse(text, (key, value) => {
      if (Object.hasOwn(Object.prototype, key) || key === 'prototype') throw Error('Unknown field')
      if (typeof value === 'number' && (!Number.isFinite(value) || Math.abs(value) > 1e10))
        throw Error('Out of range')
      if ([key, value].some((v) => typeof v === 'string' && (v.length > 512 || /[<>]/.test(v))))
        throw Error('Unknown text')
      return value
    })
    if (file?.edition !== edition) return null
    const s = readSave(JSON.stringify(file.journey), world)
    if (!s) return null
    const p = s.player,
      f = s.post
    const [west, north, east, south] = world.data.bounds
    const onMap = (m) => m.x >= west && m.x <= east && m.z >= north && m.z <= south
    if (
      !onMap(p) ||
      Math.abs(p.y) > 5000 ||
      p.hp <= 0 ||
      !count(p.level) ||
      !count(p.xp) ||
      !count(p.lp) ||
      !count(p.coin)
    )
      return null
    if (!table(p.inv, known(world.items, count)) || !table(p.attrs, known(ATTRS, count))) return null
    if (!table(p.skills, (v, k) => Object.hasOwn(SKILLS, k) && count(v) && v <= SKILLS[k].tiers.length))
      return null
    if (s.track && !Object.hasOwn(world.quests, s.track)) return null
    if (s.waypoint && (!onMap(s.waypoint) || typeof s.waypoint.name !== 'string')) return null
    if (s.onboard && (typeof s.onboard.route !== 'string' || !Object.hasOwn(world.routeById, s.onboard.route)))
      return null
    if (
      !table(
        s.quests,
        (q, id) =>
          count(q.count) &&
          q.used.every((x) => typeof x === 'string') &&
          (q.state !== 'done' || q.step === world.quests[id].steps.length),
      )
    )
      return null
    if (
      ![s.seen, s.lore, s.visited, s.flags].every((x) => table(x, flag)) ||
      !table(s.standing, Number.isFinite)
    )
      return null
    if (!table(s.kills, timestamp) || !table(s.picked, timestamp)) return null
    if (
      !table(
        f.stock,
        known(
          HOUSES,
          (x, id) =>
            count(x?.day) &&
            count(x.left) &&
            x.left <= (f.helped[id] ? 5 : 3) + (marketRule({ world, s }, id) === 'stock' ? 2 : 0),
        ),
      )
    )
      return null
    if (
      !table(
        f.helped,
        known(HOUSES, (v) => v === 'freight' || v === 'time'),
      ) ||
      !table(f.leads, known(HOUSES, count))
    )
      return null
    if (!table(f.crew, known(CREW, flag)) || !table(f.completed, known(CREW, flag))) return null
    if (
      !table(f.landmarks, known(world.siteById, flag)) ||
      (f.focus &&
        !Object.hasOwn(world.siteById, f.focus) &&
        !Object.hasOwn(world.lampById, f.focus) &&
        !Object.hasOwn(world.courierById, f.focus))
    )
      return null
    if (
      !count(f.bells) ||
      !count(f.sales) ||
      !Number.isSafeInteger(f.profit) ||
      f.holds.length > cargoCapacity(f)
    )
      return null
    for (const [key, line] of Object.entries(f.lines)) {
      const [realm, i] = key.split(':')
      if (
        !Object.hasOwn(VERSES, realm) ||
        !/^[0-2]$/.test(i) ||
        key !== realm + ':' + i ||
        VERSES[realm][i] !== line
      )
        return null
    }
    return s
  } catch {
    return null
  }
}
