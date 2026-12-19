// Read-only projections of the same prices, travel legs and training rules
// that the player encounters in the world. A page turn never advances time.
import { ATTRS, SKILLS, xpForLevel } from '../sim/game.js'
import { guide, legText } from '../sim/itinerary.js'
import { HOUSES, GOODS } from '../data/houses.js'
import { standingWord } from './chart.js'
import { distance, metres, esc } from './postbook.js'
import { shores, stamp, emblem } from './engraving.js'

const byDistance = (g) => (a, b) => distance(a, g.p) - distance(b, g.p)
const at = (g, t) => metres(distance(g.p, t))
const signed = (n) => (n > 0 ? '+' + n : String(n))
const badge = (label, value) => `<div class="fact">${label}<strong>${value}</strong></div>`
const line = (label, value) => `<div class="entryline"><span>${label}</span><b>${value}</b></div>`

export function plate(g, title) {
  const where = g.world.locate(g.p.x, g.p.z)
  const port = g.s.onboard ? 'Aboard' : where.town?.name || where.realm?.name || 'On the road'
  const minutes = Math.floor(g.hour() * 60)
  const time = String(Math.floor(minutes / 60)).padStart(2, '0') + ':' + String(minutes % 60).padStart(2, '0')
  return `<div class="bookplate"><img alt=""><div>
  <small class="rubric">${esc(port)} &nbsp; · &nbsp; Day ${g.post.day + 1} &nbsp; · &nbsp; ${time}</small>
  <h2>${title}</h2></div></div>`
}

function sealRow(g) {
  const realms = Object.keys(shores)
  const held = (r) => g.count('seal_' + shores[r][0]) > 0
  return `<h3>Seals of the Accord <span>${realms.filter(held).length} / ${realms.length}</span></h3>
 <div class="dies">${realms
   .map((r) => {
     const got = held(r),
       id = 'main_' + shores[r][0],
       name = esc(g.world.realmById[r].name)
     const label = esc(g.world.items['seal_' + shores[r][0]].name) + (got ? ' · Held' : ' · Still sought')
     const tag = g.qs(id) ? 'button' : 'div'
     return `<${tag} title="${label}" aria-label="${name} · ${label}" ${tag === 'button' ? 'data-act="quest" data-k="' + id + '"' : ''}>${stamp(r, got)}<span>${name}</span></${tag}>`
   })
   .join('')}</div>`
}

export function trackQuest(g, id) {
  if (!g.step(id)) return false
  g.s.waypoint = null
  g.s.post.focus = null
  g.s.track = id
  return true
}

function progress(g, id) {
  const goal = g.step(id).goal
  if (!goal.count || goal.type === 'deliver') return ''
  const n = goal.type === 'collect' ? Math.min(g.count(goal.item), goal.count) : g.qs(id).count
  return ` <b>${n} / ${goal.count}</b>`
}

function directions(g, q) {
  const aim = g.target(q.id)
  const plan = guide(g, aim)
  const pinned = g.s.waypoint
  const tracking = !pinned && g.tracked()?.id === q.id
  const name = aim?.name || (aim ? g.world.locate(aim.x, aim.z).realm?.name : '')
  const trail = plan.legs.length
    ? `<ol class="routelegs">${plan.legs.map((l) => '<li>' + esc(legText(g.world, l)) + '</li>').join('')}</ol>`
    : ''
  return `<div class="directions">
 <small class="rubric">Next step</small>
 <p class="nextstep">${esc(g.step(q.id).text)}${progress(g, q.id)}</p>
 ${plan.heading && (!trail || plan.riding || plan.heading.includes(' · ')) ? '<b>' + esc(plan.heading) + '</b>' : ''}${trail}
 ${aim ? '<p class="landmark">' + esc(name || 'Objective') + ' &nbsp; · &nbsp; ' + at(g, aim) + ' direct</p>' : ''}
 ${pinned ? '<p class="divert">Compass pinned to <b>' + esc(pinned.name) + '</b></p>' : ''}
 ${tracking ? '<b class="follows">◆&nbsp; On your compass</b>' : `<button data-act="track" data-k="${q.id}">${pinned ? 'Replace pin and track' : 'Track this quest'}</button>`}
 <button class="quiet" data-tab="chart">Open chart</button></div>`
}

function questPanel(g, q) {
  if (!q) return '<h3>No open quests</h3>'
  const qs = g.qs(q.id),
    complete = g.done(q.id)
  const chapter =
    q.kind !== 'main'
      ? 'Side task'
      : q.chapter === 'Prologue' || q.chapter === 'Finale'
        ? q.chapter
        : 'Chapter ' + q.chapter
  const prior = q.steps.slice(0, complete ? q.steps.length : qs.step)
  return `<article class="record">
 <small class="rubric">${esc(chapter)} &nbsp; · &nbsp; ${esc(g.world.realmById[q.realm]?.name)}</small>
 <h2>${esc(q.title)}</h2>
 <p>${esc(q.summary)}</p>
 ${complete ? '<b class="follows">◆&nbsp; Completed</b>' : directions(g, q)}
 ${prior.length ? `<details><summary>Steps taken · ${prior.length}</summary><ol>${prior.map((s) => '<li>' + esc(s.text) + '</li>').join('')}</ol></details>` : ''}
 ${sealRow(g)}</article>`
}

export function journalPage(g, selection) {
  const order = (q) => (g.done(q.id) ? 2 : 0) + (q.kind === 'main' ? 0 : 1)
  const quests = Object.keys(g.s.quests)
    .map((id) => g.quest(id))
    .sort((a, b) => order(a) - order(b))
  const sel = quests.find((q) => q.id === selection) || g.tracked() || quests[0]
  const lore = g.world.loreStones.filter((l) => g.s.lore[l.id])
  const card = (q) =>
    `<button data-act="quest" data-k="${q.id}" aria-pressed="${q === sel}"><small>${q.kind === 'main' ? 'Chronicle' : 'Side task'}${g.tracked()?.id === q.id && !g.s.waypoint ? ' · Tracking' : ''}</small>${esc(q.title)}</button>`
  const done = quests.filter((q) => g.done(q.id))
  return `<div class="folio questbook"><div class="contents">
 <h3>Under way <span>${quests.length - done.length}</span></h3>
 ${
   quests
     .filter((q) => !g.done(q.id))
     .map(card)
     .join('') || '<p>All accepted quests are complete.</p>'
 }
 ${done.length ? `<details ${done.includes(sel) ? 'open' : ''}><summary>Completed · ${done.length}</summary>${done.map(card).join('')}</details>` : ''}
 <h3>Stone inscriptions <span>${lore.length} / ${g.world.loreStones.length}</span></h3>
 ${lore.map((l) => `<details><summary>${esc(g.world.townById[l.town]?.name || g.world.realmById[l.realm].name)}</summary><p class="inscription">${esc(l.text)}</p></details>`).join('') || '<p>Look for carved stones by the wells. Read one to keep its words here.</p>'}
 </div>${questPanel(g, sel)}</div>`
}

export function salesFor(g, good) {
  // Market prices only. Workroom and repair rewards are separate, one-time trades.
  return Object.values(g.world.posts)
    .filter((p) => HOUSES[p.town].demand === good)
    .map((site) => ({ site, price: g.post.price(site.town, good), d: distance(g.p, site) }))
    .sort((a, b) => b.price - a.price || a.d - b.d)
}

function postButton(g, p, label) {
  return `<button data-act="mark-post" data-k="${p.id}">${p.id === g.s.post.focus ? 'Clear pin' : label} · ${at(g, p)}</button>`
}

function market(g, good, cost, amount = 1) {
  const offers = salesFor(g, good)
  const first = offers[0]
  if (!first) return ''
  const name = (p) => esc(g.world.townById[p.town].name)
  const earnings = first.price * amount - cost
  return `<div class="buyer"><small class="rubric">Best sale today</small>
 <p>${name(first.site)} pays <b>${first.price} coin</b> each. ${signed(earnings)}${amount > 1 ? ' total' : ''} before travel.</p>
 ${postButton(g, first.site, 'Pin ' + name(first.site))}
 ${
   offers.length > 1
     ? `<details><summary>Other buyers · ${offers.length - 1}</summary>${offers
         .slice(1)
         .map((o) => line(postButton(g, o.site, 'Pin ' + name(o.site)), o.price + ' coin'))
         .join('')}</details>`
     : ''
 }</div>`
}

function freight(g) {
  const P = g.post,
    lots = P.s.holds
  const source = Object.values(g.world.posts).sort(byDistance(g))[0]
  const group = new Map()
  for (const lot of lots) {
    const order = group.get(lot.good) || { good: lot.good, sources: new Set(), cost: 0, amount: 0 }
    order.amount++
    order.cost += lot.cost
    order.sources.add(g.world.townById[lot.from].name)
    group.set(lot.good, order)
  }
  const local = HOUSES[source.town],
    price = P.price(source.town, local.supply)
  const place = esc(g.world.townById[source.town].name)
  const shipments = Array.from(
    group.values(),
    (l) => `<div class="manifest">
 <div class="lot">${emblem('cargo')}<div><b>${GOODS[l.good].name} × ${l.amount}</b>
 <p>${esc([...l.sources].join(', '))} · ${l.cost} coin total cost</p></div></div>
 ${market(g, l.good, l.cost, l.amount)}</div>`,
  ).join('')
  const empty = `<div class="lot">${emblem('cargo')}<div><b>Load at ${place}</b><p>Ask ${local.name} for ${GOODS[local.supply].name.toLowerCase()}.</p></div></div>
 <p>${P.stock(source.town) ? P.stock(source.town) + ' bundles at ' + price + ' coin each.' : 'Sold out until midnight.'}</p>
 ${postButton(g, source, 'Pin ' + local.name)}${market(g, local.supply, price)}`
  return `<div class="freight"><h3>Freight <span>${lots.length} / ${P.capacity} bundles</span></h3>
 ${shipments || empty}
 <button class="quiet" data-act="freight">All prices &amp; posts &nbsp;→</button></div>`
}

function piece(g, k) {
  const it = g.world.items[k],
    n = g.count(k),
    held = g.p.weapon === k
  let action = '',
    about = esc(it.about)
  const use = (what) => `<button data-act="use" data-k="${k}">${what}</button>`
  if (it.kind === 'weapon') {
    const needs = ['str', 'dex'].find((a) => g.p.attrs[a] < (it[a] || 0))
    about += ' Base damage ' + it.damage + '.'
    action = held
      ? '<b class="follows">In hand</b>'
      : needs
        ? '<b class="cost">Needs ' + ATTRS[needs] + ' ' + it[needs] + '</b>'
        : use('Wield')
  }
  if (it.kind === 'potion') {
    const full = g.p.hp >= g.maxHp()
    if (g.post.s.partner === 'halcyra') about += ' Your companion adds 15.'
    action = full ? '<b class="follows">Full health</b>' : use('Drink')
  }
  const seal = it.kind === 'seal' && Object.keys(shores).find((r) => 'seal_' + shores[r][0] === k)
  return `<div class="lot item">${seal ? stamp(seal, true) : emblem(it.kind)}<div><b>${esc(it.name)}${n > 1 ? ' × ' + n : ''}</b><p>${about}</p></div>${action}</div>`
}
export function packPage(g) {
  const p = g.p
  const groups = [
    ['Ready to use', ['weapon', 'potion']],
    ['Charter & errands', ['quest', 'seal']],
    ['Materials', ['herb', 'ore', 'trophy']],
  ]
  const inventory = groups
    .map(([title, kinds]) => {
      const keys = Object.keys(p.inv)
        .filter((k) => kinds.includes(g.world.items[k]?.kind))
        .sort((a, b) => Number(p.weapon === b) - Number(p.weapon === a))
      return keys.length
        ? `<h3>${title}<span>${keys.reduce((n, k) => n + g.count(k), 0)}</span></h3>${keys.map((k) => piece(g, k)).join('')}`
        : ''
    })
    .join('')
  return `<div class="folio packing"><div>
 <div class="facts">${badge('Purse', p.coin + ' coin')}${badge('Health', Math.ceil(p.hp) + ' / ' + g.maxHp())}${badge('Damage', g.damage())}${badge('Belt', g.count('healing_draught') + g.count('strong_draught') + ' doses')}</div>
 ${inventory}<p class="footnote">Press <kbd>Q</kbd> on the road for a draught. You drink the smaller one first.</p>
 </div>${freight(g)}</div>`
}

export function tutors(g, key, isSkill) {
  return g.world.npcs
    .filter((n) => n.trainer)
    .sort(byDistance(g))
    .flatMap((n) => {
      const offer = isSkill ? g.canLearn(n, key) : g.canTrainAttr(n, key)
      return offer.lp ? [{ npc: n, offer }] : []
    })
}

function lesson(g, key, isSkill) {
  const p = g.p,
    level = isSkill ? p.skills[key] : p.attrs[key]
  const skill = isSkill ? SKILLS[key] : null
  const current = skill ? skill.tiers[level - 1] || 'Untrained' : level
  const next = skill ? skill.tiers[level] : level + 1
  const tutor = tutors(g, key, isSkill)[0]
  const title = skill ? skill.name : ATTRS[key]
  const header = `<span>${title}</span><b>${current}</b>`
  if (!tutor) return line(title, current)
  const { npc: n, offer } = tutor
  const marked = g.s.waypoint?.name === n.name
  return `<details class="lesson"><summary>${header}</summary>
 ${skill ? '<p>' + esc(skill.about) + '</p>' : ''}
 <p><b>${title} · ${next}</b> &nbsp; ${offer.lp} LP &nbsp; · &nbsp; ${offer.coin} coin</p>
 <p>${offer.ok ? 'Ready to learn' : esc(offer.why)} · ${esc(g.world.townById[n.town].name)}</p>
 <button data-act="tutor" data-k="${n.id}">${marked ? 'Clear pin' : 'Pin ' + esc(n.name)} · ${at(g, n)}</button>
 </details>`
}

export function characterPage(g) {
  const p = g.p,
    W = g.world
  const previous = xpForLevel(p.level - 1),
    next = xpForLevel(p.level)
  const standing = Object.entries(g.s.standing)
    .filter(([f]) => W.factions[f])
    .map(([f, n]) => {
      const house = W.factions[f]
      return line(
        esc(house.name) + '<small>' + esc(W.realmById[house.realm]?.name) + '</small>',
        `<span class="standing s${Math.sign(n)}">${standingWord(n)} (${signed(n)})</span>`,
      )
    })
    .join('')
  const visited = W.realms
    .filter((r) => g.s.visited[r.id])
    .map((r) => esc(r.name))
    .join(', ')
  const stats = `<div class="facts">
 ${badge('Level', p.level)}${badge('Learning', p.lp + ' LP')}${badge('Coin', p.coin)}${badge('Health', Math.ceil(p.hp) + ' / ' + g.maxHp())}${badge('Stamina', Math.ceil(p.sp) + ' / ' + g.maxSp())}</div>
 <div class="xp-line"><label>Experience <progress max="${next - previous}" value="${p.xp - previous}"></progress>${p.xp} / ${next}</label></div>`
  return `<div class="folio character"><div>${stats}
 <h3>Training</h3><p class="footnote">Choose an attribute or skill to find your next teacher.</p>
 <div class="lessons"><div>${Object.keys(ATTRS)
   .map((k) => lesson(g, k, false))
   .join('')}</div>
 <div>${Object.keys(SKILLS)
   .map((k) => lesson(g, k, true))
   .join('')}</div></div>
 <h3>In hand</h3><div class="lot">${emblem('weapon')}<div><b>${esc(g.weapon().name)}</b>
 <p>${g.damage()} damage · Guard lets through ${Math.round(g.blockFactor() * 100)}%</p></div><button class="quiet" data-tab="pack">Pack</button></div>
 <h3>Shores visited</h3><p>${visited || 'None yet.'}</p>
 </div><div class="standing-list"><h3>Standing</h3>${standing}</div></div>`
}
