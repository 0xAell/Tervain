import { LETTERS, VERDICTS } from '../data/letters.js'
import { GOODS, HOUSES } from '../data/houses.js'

export function mandate(g, realm) {
  if (!Object.hasOwn(LETTERS, realm)) return null
  const letter = LETTERS[realm]
  if (!g.done(letter.quest)) return null
  const flag = Object.keys(letter.acts).find((f) => g.s.flags[f])
  if (!flag) return null
  const [town, service, request, reply] = letter.acts[flag]
  const house = HOUSES[town]
  const supply = GOODS[house.supply].name
  const reward =
    service === 'stock'
      ? 'Two more bundles of ' + supply.toLowerCase() + ' each day.'
      : service === 'buy'
        ? supply + ' costs one coin less.'
        : 'Two more coins for each bundle the house requests.'
  return {
    realm,
    town,
    flag,
    quest: letter.quest,
    service,
    request,
    reply,
    reward,
    house,
    title: letter.title,
    sent: g.s.post.letters?.[realm] || null,
  }
}
export function marketRule(g, id) {
  const region = g.world.townById[id]?.realm
  if (!g.s.post.letters?.[region]) return
  const acts = LETTERS[region].acts
  const flag = Object.keys(acts).find((f) => g.s.flags[f])
  return acts[flag]?.[1]
}
export function lettersHeld(g) {
  return Object.keys(LETTERS)
    .map((realm) => mandate(g, realm))
    .filter(Boolean)
}
export function postscript(g) {
  if (!g.done('main_moot') || Object.keys(g.s.post.letters).length !== 6) return null
  const ending = Object.keys(VERDICTS).find((f) => g.s.flags[f])
  return VERDICTS[ending] || null
}
export function validLetters(s) {
  const entries = s.post?.letters
  if (entries === undefined) return true
  if (!entries || Array.isArray(entries) || typeof entries !== 'object') return false
  return Object.entries(entries).every(([region, service]) => {
    if (!Object.hasOwn(LETTERS, region) || !['hand', 'relay'].includes(service)) return false
    const { quest, acts } = LETTERS[region]
    return (
      s.quests[quest]?.state === 'done' && Object.keys(acts).filter((f) => s.flags?.[f] === true).length === 1
    )
  })
}

// Callers only identify the post or the moving courier. Re-read the
// ruling, current location and delivery state when the player confirms.
export function deliver(g, site) {
  const relay = site?.kind === 'courier'
  const W = g.world,
    P = g.post
  const letter = mandate(g, site?.realm)
  const closed = { ok: false, why: 'There is no open letter for this stop.' }
  if (!letter || letter.sent || !P.near(site)) return closed
  if (relay) {
    if (!W.trains?.includes(site) || site.time == null || Math.abs(site.time - g.s.t) > 0.1) return closed
  } else if (W.posts[letter.town] !== site) return closed

  const received = P.s.letters
  received[letter.realm] = relay ? 'relay' : 'hand'
  if (letter.service === 'stock') {
    for (const town of W.realmById[letter.realm].towns) {
      const saved = P.s.stock[town.id]
      if (saved?.day === P.day) saved.left += 2
    }
  }
  const town = W.townById[letter.town]
  const f = town.faction
  g.reward({ xp: 55, standing: !relay && f ? { [f]: 3 } : {} })
  P.clearPin(W.posts[letter.town].id)
  if (W.courierById[P.s.focus]?.realm === letter.realm) P.clearPin(P.s.focus)
  const count = Object.keys(received).length
  const post = count === 3 || count === 6 ? ' An extra loop on the pack. +1 cargo space.' : ''
  g.emit('post', { text: letter.title + ' · ' + count + '/6 delivered.' + post })
  return { ok: true, text: letter.reply + '  ·  ' + letter.reward + post }
}
