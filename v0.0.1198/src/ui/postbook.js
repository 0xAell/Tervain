import { LETTERS } from '../data/letters.js'
import { mandate, deliver, lettersHeld, postscript } from '../sim/letters.js'
import { lineState, settleLine } from '../sim/signals.js'
import { stamp } from './engraving.js'
import { currentGuide, legText } from '../sim/itinerary.js'
import { HOUSES, CREW, GOODS, VERSES } from '../data/houses.js'

const notes = ['Low', 'Middle', 'High']
const leave = (ui) => ({ text: 'Take your leave.', fn: () => ui.closeTalk() })
export const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z)
export const metres = (d) => (d < 1000 ? Math.round(d) + ' m' : (d / 1000).toFixed(1) + ' km')
const coin = (n) => n + ' coin'
const names = (W, id) => W.townById[id].name
export const esc = (s) =>
  String(s ?? '').replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  )
const btn = (label, act, k = '', disabled = false) =>
  '<button data-road="' +
  act +
  '" data-id="' +
  esc(k) +
  '" ' +
  (disabled ? 'disabled' : '') +
  '>' +
  esc(label) +
  '</button>'

export function openSite(ui, site, sound) {
  const g = ui.game,
    P = g.post,
    s = P.s,
    W = ui.world
  const id = site.town,
    home = HOUSES[id]
  const title =
    site.kind === 'courier'
      ? 'Bellhart post · ' + site.hart
      : home
        ? home.role + ' · ' + names(W, id)
        : names(W, site.from) + ' to ' + names(W, site.to)
  ui.talk = { npc: { ...site, title }, queue: [], waiting: false }
  ui.dlg.hidden = false
  function show(text, ...choices) {
    ui.say('npc', text)
    ui.setTopics([...choices, leave(ui)])
  }
  function finish(res, next) {
    show(res.ok ? res.text : res.why, ...(next ? [{ text: 'Back to the post.', fn: next }] : []))
  }
  if (site.kind === 'courier') {
    const letter = mandate(g, site.realm)
    const choices = []
    const follow = W.posts[site.heading]
    if (letter && !letter.sent)
      choices.push({
        cls: 'quest',
        text: 'Entrust the letter for ' + names(W, letter.town) + '.',
        fn: () =>
          show(letter.request + ' ' + letter.reward + ' A personal visit would also earn local standing.', {
            text: 'Give it to the bellhart post.',
            fn: () => finish(deliver(g, site)),
          }),
      })
    choices.push({
      text: 'Mark ' + W.townById[site.heading].name + ' on my compass.',
      fn: () => {
        pin(g, follow.id)
        ui.closeTalk()
        ui.feed('The next post is marked.')
      },
    })
    const dose = 'healing_draught'
    choices.push({
      text: 'Buy a healing draught · 30 coin',
      fn: () => {
        if (g.p.coin < 30 || !P.near(site)) return show('Keep your coin. There are herbs along the verge.')
        g.p.coin -= 30
        g.reward({ items: { [dose]: 1 } })
        show('Loosen the cork before you need it.')
      },
    })
    const reply = letter?.sent ? ' ' + letter.reward : ''
    show(site.greeting + ' I’m bound for ' + names(W, site.heading) + '.' + reply, ...choices)
    return
  }
  if (!home) {
    if (s.landmarks[site.id]) {
      show(site.kind === 'song' ? s.lines[site.realm + ':' + site.verse] : 'You have already stopped here.')
    } else if (site.kind === 'song') {
      let input = []
      const play = (error = false) => {
        const score = site.notes.map((n) => notes[n]).join('  ·  ')
        show(
          (error ? 'Try again. ' : '') +
            'The carving reads “' +
            score +
            '”.   ' +
            (input.length
              ? input.map((n) => notes[n]).join('  ·  ') + ' …'
              : 'Echo the four notes from left to right.'),
          ...notes.map((text, i) => ({
            text,
            fn: () => {
              input.push(i)
              sound.note?.(i)
              g.emit('stone-note', { id: site.id, note: i })
              if (input.length < 4) return play()
              const result = P.reach(site, input)
              if (result.ok) return finish(result)
              input = []
              play(true)
            },
          })),
          {
            text: 'Hear the carving again.',
            fn: () => {
              input = []
              g.emit('stone-song', { id: site.id, notes: site.notes })
              play()
            },
          },
        )
      }
      g.emit('stone-song', { id: site.id, notes: site.notes })
      play()
    } else {
      const actions = {
        camp: 'Take the draught.',
        cairn: 'Claim the runner’s fee.',
        cache: 'Unwrap the oilcloth.',
        well: 'Drink and recover.',
      }
      const words = {
        camp: 'The pot is warm. Someone has left a bottle wrapped in a scarf.',
        cairn: 'A slot in the lowest stone carries the mark of the old post road.',
        cache: 'Two gathers of herbs and a sliver of ore, wrapped against the rain.',
        well: 'A clean spring, with a dipper on a length of chain.',
      }
      show(words[site.kind], { text: actions[site.kind], fn: () => finish(P.reach(site)) })
    }
    return
  }
  const wares = () => {
    const stock = P.stock(id)
    const supply = GOODS[home.supply].name
    const demand = GOODS[home.demand].name
    const destinations = Object.values(HOUSES)
      .filter((h) => h.demand === home.supply)
      .sort((a, b) => distance(W.posts[a.id], site) - distance(W.posts[b.id], site))
    const choices = []
    if (stock)
      choices.push({
        text: 'Load ' + supply.toLowerCase() + ' · ' + coin(P.price(id, home.supply)),
        fn: () => {
          const r = P.buy(id)
          if (r.ok) wares()
          else finish(r, wares)
        },
      })
    for (const good of new Set(s.holds.map((x) => x.good))) {
      const i = s.holds.findIndex((x) => x.good === good)
      choices.push({
        text:
          'Sell ' +
          GOODS[good].name.toLowerCase() +
          ' · ' +
          coin(P.price(id, good)) +
          ' (paid ' +
          s.holds[i].cost +
          ')',
        fn: () => {
          P.sell(id, i)
          wares()
        },
      })
    }
    show(
      g.p.coin +
        ' coin · ' +
        s.holds.length +
        '/' +
        P.capacity +
        ' bundles. ' +
        supply +
        ' in stock: ' +
        stock +
        '. ' +
        (destinations.length ? names(W, destinations[0].id) + ' needs it. ' : '') +
        'We pay ' +
        coin(P.price(id, home.demand)) +
        ' for ' +
        demand.toLowerCase() +
        '.',
      ...choices,
      { text: 'Other business.', fn: post },
    )
  }
  const post = () => {
    const choices = [],
      c = CREW[id],
      withMe = CREW[s.partner]
    const letter = mandate(g, site.realm)
    if (letter?.town === id && !letter.sent)
      choices.push({
        cls: 'quest',
        text: 'Deliver the letter · ' + letter.title,
        fn: () =>
          show(
            letter.request + ' ' + letter.reward,
            { text: 'Hand it over · +3 standing', fn: () => finish(deliver(g, site), post) },
            { text: 'Read it later.', fn: post },
          ),
      })
    if (!s.helped[id]) {
      choices.push({
        cls: 'quest',
        text: home.title + ' · work 90 min for 6 coin',
        fn: () => finish(P.work(id, 'time'), post),
      })
      if (s.holds.some((x) => x.good === home.demand))
        choices.push({
          text: 'Deliver ' + GOODS[home.demand].name + ' instead · ' + coin(GOODS[home.demand].base + 14),
          fn: () => finish(P.work(id, 'freight'), post),
        })
    } else if (c && !s.crew[id])
      choices.push({
        cls: 'quest',
        text: 'Meet ' + c.name + ' · ' + c.craft,
        fn: () =>
          show(
            c.why + '  — ' + c.name,
            { text: 'Travel together to ' + names(W, c.to) + '.', fn: () => finish(P.join(id), post) },
            { text: 'Another time.', fn: post },
          ),
      })
    if (withMe?.to === id && !s.completed[s.partner])
      choices.push({
        text: 'Ask ' + withMe.name + ' about the visit.',
        cls: 'quest',
        fn: () => finish(P.arrive(id), post),
      })
    if (s.helped[id])
      choices.push({ text: 'Enter the workroom · scales, ledger and bed', fn: () => ui.hooks.house(id) })
    let words = s.helped[id] ? home.after : home.ask
    if (id === 'millrest') {
      const m = P.mill()
      if (m.available)
        choices.push({ text: 'Grind flour · 30 min for ' + coin(m.pay), fn: () => finish(P.grind(), post) })
      if (s.helped[id] || m.forged) words = m.report + ' ' + m.rule
    }
    if (letter?.sent && letter.town === id) words = letter.reply
    choices.push({ text: 'Trade freight · ' + GOODS[home.supply].name + ' for sale', fn: wares })
    choices.push({
      text: 'See roads and companions.',
      fn: () => {
        ui.closeTalk()
        ui.openPanel('road')
      },
    })
    const w = W.watches.find((v) => v.home === id)
    if (w) {
      const { count, next, paid } = lineState(g, w)
      const markLamp = () => {
        pin(g, next.id)
        ui.closeTalk()
        ui.feed(next.name + ' marked on the compass.')
      }
      choices.push({
        text: paid
          ? w.name + ' · news from the watch'
          : next
            ? w.name + ' · ' + count + '/3 lamps'
            : 'Collect watch pay · ' + w.name,
        fn: () => {
          if (paid) return show(w.reply, { text: 'Other business.', fn: post })
          if (next)
            return show(
              w.need + ' Light all three lamps, then come back for your pay or a pass for the carts.',
              { text: 'Mark ' + next.name + ' · ' + metres(distance(g.p, next)), fn: markLamp },
              { text: 'Other business.', fn: post },
            )
          show(
            w.reply + ' The clerk has your pay. Take the coin or put it towards a lifetime pass.',
            { text: 'Take 48 coin.', fn: () => finish(settleLine(g, w, 'purse'), post) },
            {
              text: 'Choose free post carts across ' + W.realmById[w.realm].name + '.',
              fn: () => finish(settleLine(g, w, 'cart'), post),
            },
            { text: 'Decide later.', fn: post },
          )
        },
      })
    }
    show(words, ...choices)
  }
  post()
}

export function routeLabel(g, site) {
  if (site.kind === 'post') return HOUSES[site.town].name + ' · ' + names(g.world, site.town)
  return site.name + ' · ' + g.world.realmById[site.realm].name
}

export function pin(g, id) {
  const target = g.world.siteById[id] || g.world.lampById[id] || g.world.courierById[id]
  g.s.post.focus = target?.id || null
  g.s.waypoint = target ? { x: target.x, z: target.z, name: routeLabel(g, target) } : null
}

export function postBook(ui) {
  const g = ui.game,
    P = g.post,
    s = P.s,
    W = g.world
  const view = ui.panel.querySelector('[data-view=road]')
  const town = W.locate(g.p.x, g.p.z).town
  const sel = W.siteById[s.focus] || W.lampById[s.focus] || W.courierById[s.focus]
  const order = (a, b) => distance(a, g.p) - distance(b, g.p)
  const mark = (p, label) =>
    btn((p.id === s.focus ? 'Unmark' : 'Pin ' + label) + ' · ' + metres(distance(g.p, p)), 'pin', p.id)
  const nearest = Object.values(W.posts).sort(order)[0]
  const stops = W.sites.filter((x) => x.kind !== 'post' && !s.landmarks[x.id]).sort(order)
  const roads = W.towns.filter((t) => P.cart(t.id).ok)
  const services = Object.entries(CREW)
    .map(([id, c]) => {
      const known = s.crew[id],
        active = s.partner === id
      const home = names(W, id)
      const goal = s.completed[id] ? null : known ? W.posts[c.to] : W.posts[id]
      const why = known
        ? s.completed[id]
          ? c.end
          : c.why
        : 'Help ' + HOUSES[id].name + ' in ' + home + ' to meet this traveller.'
      return (
        '<article><small>' +
        c.craft +
        (active ? ' · Travelling together' : s.completed[id] ? ' · Visit complete' : '') +
        '</small><h3>' +
        c.name +
        '</h3><p>' +
        why +
        '</p><p class="talent">' +
        c.talent +
        '</p>' +
        (goal ? mark(goal, names(W, goal.town)) : '') +
        (known
          ? btn(active ? 'Part ways' : 'Travel together', 'join', active ? '' : id, !!g.s.onboard || !town)
          : '') +
        '</article>'
      )
    })
    .join('')
  const songs = Object.keys(VERSES)
    .map((r) => {
      const stone = stops.find((x) => x.realm === r && x.kind === 'song' && !s.lines[r + ':' + x.verse])
      const found = VERSES[r].filter((_, i) => s.lines[r + ':' + i]).length
      const lines = VERSES[r]
        .map((_, i) => {
          const words = s.lines[r + ':' + i]
          const target = stops.find((x) => x.realm === r && x.kind === 'song' && x.verse === i)
          if (words) return '<li>' + esc(words) + '</li>'
          if (!target) return '<li>Undiscovered verse</li>'
          return '<li class="unheard">' + names(W, target.from) + ' to ' + names(W, target.to) + '</li>'
        })
        .join('')
      return (
        '<article class="songpage">' +
        stamp(r, P.hasSong(r)) +
        '<small>' +
        (P.hasSong(r) ? 'Recovered' : 'Verses · ' + found + ' / 3') +
        '</small><h3>' +
        W.realmById[r].name +
        '</h3><ol>' +
        lines +
        '</ol>' +
        (stone ? mark(stone, 'verse ' + (stone.verse + 1)) : '') +
        '</article>'
      )
    })
    .join('')
  const list = Object.values(W.posts)
    .sort(order)
    .map((p) => {
      const h = HOUSES[p.town]
      return (
        '<tr><td>' +
        names(W, p.town) +
        '</td><td>' +
        h.name +
        '<br><small>' +
        (s.stamps[p.town] ? '◆ ' : s.helped[p.town] ? '✓ ' : '') +
        h.title +
        '</small></td><td>' +
        GOODS[h.supply].name +
        ' · ' +
        P.price(p.town, h.supply) +
        '</td><td>' +
        GOODS[h.demand].name +
        ' · ' +
        P.price(p.town, h.demand) +
        '</td><td>' +
        mark(p, 'post') +
        '</td></tr>'
      )
    })
    .join('')
  const cargo = s.holds
    .map((l) => GOODS[l.good].name + ' from ' + names(W, l.from) + ' (' + l.cost + ')')
    .join(' · ')
  const tab = ui.roadPage || 'route'
  const letters = lettersHeld(g)
  const ready = letters.filter((l) => !l.sent).length
  const tabs = {
    route: 'On the road',
    crew: 'Companions',
    trade: 'Freight',
    songs: 'Songs',
    lights: 'Lamps',
    letters: ready ? 'Letters · ' + ready : 'Letters',
  }
  const head =
    '<div class="roadtop"><div><small>' +
    (town ? town.name : 'Travelling') +
    ' &nbsp; / &nbsp; ' +
    P.projectCount +
    ' of 25 posts restored</small><h2>The post road</h2></div><span>' +
    Object.entries(tabs)
      .map(([id, text]) => btn(text, 'page', id, id === tab))
      .join('') +
    '</span></div>'
  const travel = currentGuide(g)
  const plan = travel.legs.map((leg) => '<li>' + esc(legText(W, leg)) + '</li>').join('')
  const direction = travel.locked
    ? '<p>' + esc(travel.heading) + '</p>'
    : plan
      ? '<h3>' +
        (g.s.waypoint ? 'To your pin' : 'To your objective') +
        '</h3><ol class="itinerary">' +
        plan +
        '</ol>'
      : ''
  const body = {
    letters: tab === 'letters' ? lettersPage(g, letters, mark) : '',
    lights:
      tab === 'lights'
        ? '<p>' +
          W.lamps.filter((l) => g.s.flags[l.id]).length +
          ' / 18 lamps lit. Turn the mirrors at each lamp with E. Finish a line for 48 coin or a permanent cart pass on that shore.</p><div class="roadgrid">' +
          W.watches
            .slice()
            .sort((a, b) => order(a.lamps[0], b.lamps[0]))
            .map((w) => {
              const { count, next, paid } = lineState(g, w)
              const realm = W.realmById[w.realm].name
              const outcome =
                paid === 'cart' ? 'Cart pass' : paid ? 'Wages collected' : next ? w.stamp : 'Pay waiting'
              return (
                '<article class="watch-page"><small>' +
                esc(realm) +
                ' · ' +
                count +
                '/3 · ' +
                esc(outcome) +
                '</small><h3>' +
                esc(w.name) +
                '</h3><p>' +
                esc(next ? w.need : w.reply) +
                '</p><div>' +
                w.lamps
                  .map((l) => (g.s.flags[l.id] ? '<span>✓ ' + esc(l.name) + '</span>' : mark(l, l.name)))
                  .join('') +
                '</div>' +
                (paid ? '' : mark(W.posts[w.home], names(W, w.home) + ' post')) +
                '</article>'
              )
            })
            .join('') +
          '</div>'
        : '',
    route:
      '<div class="roadcolumns"><div><h3>' +
      (sel ? 'Pinned destination' : 'Nearest post') +
      '</h3><p>' +
      esc(routeLabel(g, sel || nearest)) +
      '</p>' +
      mark(sel || nearest, sel ? 'stop' : 'post') +
      direction +
      '<h3>From here</h3><p>In town, take a direct cart. Help both posts for free passage. For another shore, find a quay or mast on the chart.</p>' +
      (roads.length
        ? roads.map((t) => btn(t.name + ' · ' + P.cart(t.id).description, 'cart', t.id)).join('')
        : '<p>There are no carts available here.</p>') +
      '</div><div><h3>Along the verge</h3><p>Look for fires, cairns, singing stones and springs. Use E nearby.</p>' +
      stops
        .slice(0, 5)
        .map((p) => mark(p, p.name))
        .join('') +
      '<h3>Water rights</h3><p>' +
      (g.s.flags.wells_turn
        ? 'The mill and quarry share the Rill by the clock.'
        : g.s.flags.wells_free
          ? 'You broke the iron bar. The mills have their water.'
          : g.s.flags.wells_kept
            ? 'The Wardens control the flow. Their accounts are public.'
            : P.witnessed
              ? 'Both keepers signed. You can propose a rotation at the upper sluice.'
              : 'Help Tabin in Rillford and Willa in Millrest before ruling on the sluice to open a third option.') +
      '</p></div></div>',
    crew:
      '<p>One companion travels with you. Change your company in town. Visit their destination post together.</p><div class="roadgrid">' +
      services +
      '</div>',
    trade:
      '<p><b>Common measure · ' +
      P.serviceCount +
      ' / 6 trades signed</b><br>Help a keeper to enter their workroom. Balance the scales there, then supply a town that needs the goods. Each trade signs once.</p><p><b>' +
      g.p.coin +
      ' coin &nbsp; · &nbsp; ' +
      s.holds.length +
      ' / ' +
      P.capacity +
      ' bundles · ' +
      (s.sales || 0) +
      ' sold · ' +
      ((s.profit || 0) > 0 ? '+' : '') +
      (s.profit || 0) +
      ' net on sales</b><br> ' +
      (cargo || 'Visit a keeper to load freight. Buy at the source and sell where it is needed.') +
      '</p><table><thead><tr><th>Town</th><th>Keeper</th><th>Buy here</th><th>Sell here</th><th>Compass</th></tr></thead><tbody>' +
      list +
      '</tbody></table>',
    songs:
      '<p>' +
      P.verseCount +
      ' / 18 verses · ' +
      s.bells +
      ' glass shards. Grey lines name the road to each missing verse. Six shards expand your pack. Recover all six songs before the Moot to speak for the post keepers.</p><div class="roadgrid">' +
      songs +
      '</div>',
  }
  view.innerHTML =
    head + (ui.roadMessage ? '<p class="roadnote">' + esc(ui.roadMessage) + '</p>' : '') + body[tab]
  ui.roadMessage = ''
  view.onclick = (e) => {
    const t = e.target.closest('[data-road]')
    if (!t) return
    const id = t.dataset.id
    switch (t.dataset.road) {
      case 'pin':
        pin(g, s.focus === id ? null : id)
        ui.closePanel()
        ui.feed(s.focus ? 'Marked on the compass.' : 'Mark cleared.')
        return
      case 'cart':
        return ui.hooks.cart(id)
      case 'page':
        ui.roadPage = id
        view.scrollTop = 0
        break
      case 'join': {
        const r = P.swap(id || null)
        ui.roadMessage = r.text || r.why
        break
      }
    }
    postBook(ui)
  }
}

// Show the keeper's side of each ruling only after it is earned.
function lettersPage(g, letters, mark) {
  const signed = letters.filter((l) => l.sent).length
  const entries = letters
    .map((l) => {
      const place = g.world.townById[l.town]
      const post = g.world.posts[l.town]
      const courier = g.world.trains
        .filter((c) => c.realm === l.realm)
        .sort((a, b) => distance(a, g.p) - distance(b, g.p))[0]
      const kind = l.sent === 'hand' ? 'Hand delivered' : l.sent ? 'Sent by bellhart' : 'Awaiting delivery'
      return `<article class="winter-letter">
    <div>${stamp(l.realm, !!l.sent)}<small>${esc(g.world.realmById[l.realm].name)} · ${kind}</small>
    <h3>${esc(l.title)}</h3></div>
    <p class="letter-to">To ${esc(l.house.name)} in ${esc(place.name)}</p>
    <p>${esc(l.request)}</p>
    ${l.sent ? `<p class="letter-from">“${esc(l.reply)}”</p>` : ''}
    <p class="talent">${l.sent ? 'Now in force' : 'On delivery'} · ${esc(l.reward)}</p>
    ${l.sent ? '' : mark(post, place.name) + mark(courier, 'courier ' + courier.name)}
    </article>`
    })
    .join('')
  const waiting = Object.entries(LETTERS)
    .filter(([region]) => !letters.some((l) => l.realm === region))
    .map(([region, l]) => {
      const q = g.quest(l.quest)
      const step = g.qs(l.quest)?.step || 0
      const name = g.world.realmById[region].name
      return `<article class="winter-letter unsent">
      <div>${stamp(region, false)}<small>${esc(name)} · Awaiting seal</small><h3>${esc(q.title)}</h3></div>
      <p class="letter-to">${esc(q.steps[step]?.text || q.steps[0].text)}</p>
      </article>`
    })
    .join('')
  const note = postscript(g)
  const intro = letters.length
    ? 'Deliver a ruling in person for local standing, or stop a bellhart courier on any road in that region. Both routes change trade at every post on the shore.'
    : 'Each seal you win gives you a letter to carry. The keeper who receives it puts your ruling into practice at the posts on that shore.'
  return `<div class="winter-intro"><div><h3>Letters home · ${signed} of 6 delivered</h3><p>${intro}</p></div>
 <p class="talent">${signed === 6 ? 'Both extra cargo loops fitted.' : signed >= 3 ? 'One extra cargo loop. Deliver all six for the second.' : 'Extra cargo space at three and six deliveries.'}</p></div>
 ${note ? `<p class="letter-after">${esc(note)}</p>` : ''}
 <div class="roadgrid winter-pages">${entries}${waiting}</div>`
}
