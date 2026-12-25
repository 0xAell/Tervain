import { nextDeparture } from './routes.js'

export function launchPoint(world, player) {
  const pier = world.surfaceAt(player.x, player.z)
  return pier?.kind === 'pier' && Math.abs(pier.y - player.y) < 0.5 ? pier : null
}

// Use the very same route object, lock and departure clock as the gangway.
// Never move the runner, skip time, charge a fare or alter quest flags.
export function passages(game, town) {
  return game.world.network.landings
    .filter((l) => l.from === town)
    .map((landing) => {
      const r = landing.route,
        next = nextDeparture(r, town, game.s.t)
      return {
        landing,
        ship: r.ships[next.ship].name,
        departure: next.in,
        docked: next.docked,
        locked: !!r.requires && !game.s.flags[r.requires],
        to: game.world.townById[landing.to].name,
      }
    })
}
export function markPassage(game, town, id) {
  if (game.s.onboard || launchPoint(game.world, game.p)?.owner !== town) return null
  const selected = passages(game, town).find((r) => r.landing.id === id && !r.locked)
  if (!selected) return null
  const { x, z, kind } = selected.landing
  game.s.post.focus = null
  const name = (kind === 'sea' ? 'Quay' : 'Mast') + ' · ' + selected.to
  game.s.waypoint = { x, z, name }
  return name
}
