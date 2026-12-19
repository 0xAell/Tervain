// Seven standing stones. Each has room for three brass notes from a shore.
// The last place belongs to the post road, opposite the clear approach.
const seals = [
  ['wells', 'rillmarch', 0x14655f],
  ['salt', 'saltreach', 0x1f527e],
  ['forge', 'ember', 0x94362d],
  ['winds', 'skyreach', 0x398b8f],
  ['oases', 'sunmere', 0xb45b21],
  ['lanterns', 'lanternfen', 0x703360],
  ['common', null, 0x87301d],
]
const angles = [1, 2, 3, 5, 6, 7, 4]
export const stones = seals.map(([seal, realm, color], i) => {
  const yaw = (angles[i] * Math.PI) / 4
  return { seal, realm, color, yaw, x: Math.sin(yaw) * 13, z: Math.cos(yaw) * 13 }
})
export const posts = [-5.15, 5.15]
export function reserveMoot(world) {
  const o = world.objectById.moot_stone
  const box = (x, z, hw, hd, yaw = 0) => world.addCollider({ type: 'box', x: o.x + x, z: o.z + z, hw, hd, yaw })
  box(0, 0, 1.86, 1.08)
  for (const x of posts) box(x, 0, 0.81, 0.77)
  for (const p of stones) box(p.x, p.z, 1.16, 0.7, p.yaw)
}
export function meetingState(game, station) {
  const { seal, realm } = station
  const common = !realm
  const signed = common ? !!game.s.flags.common : game.done('main_' + seal)
  const notes = common
    ? [0, 1, 2].map((n) => game.post.realmCount >= 2 * n + 2)
    : [0, 1, 2].map((n) => !!game.post.s.lines[realm + ':' + n])
  return { signed, notes }
}
