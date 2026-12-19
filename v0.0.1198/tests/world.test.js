import test from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { World } from '../src/sim/world.js'
import { Game, readSave, xpForLevel } from '../src/sim/game.js'
import { Controller } from '../src/sim/player.js'
import { vesselPose, nextDeparture } from '../src/sim/routes.js'
import { onSurface } from '../src/sim/settlements.js'

const data = JSON.parse(readFileSync(new URL('../src/data/world.json', import.meta.url)))
const chronicle = JSON.parse(readFileSync(new URL('../src/data/chronicle.json', import.meta.url)))
const world = new World(data, chronicle)

test('six realms and the Moot Isle, each with a capital on dry land', () => {
  const realms = world.realms.filter((r) => r.id !== 'moot')
  assert.equal(realms.length, 6)
  for (const R of world.realms) {
    const cap = world.townById[R.capital]
    assert.ok(cap, R.id + ' has a capital')
    assert.equal(cap.realm, R.id)
  }
})

test('every settlement stands on land and is reachable from the realm it belongs to', () => {
  for (const t of world.towns) {
    const s = world.terrain.sample(t.x, t.z)
    assert.ok(s.h > 1, `${t.id} is above the sea (${s.h.toFixed(1)})`)
    assert.equal(world.terrain.realmAt(t.x, t.z)?.id, t.realm, `${t.id} lies in ${t.realm}`)
  }
})

test('harbours reach deep water and both berths float a ship', () => {
  for (const t of world.towns.filter((t) => t.dock)) {
    for (const side of [1, -1]) {
      const b = t.dock.berth(side)
      for (let k = -16; k <= 16; k += 4) {
        const x = b.x + t.dock.dir[0] * k
        const z = b.z + t.dock.dir[1] * k
        assert.ok(world.terrain.raw(x, z) < -4, `${t.id} berth ${side} has depth along the hull`)
      }
    }
  }
})

test('sea lanes keep to deep water and sky lanes clear the land', () => {
  for (const r of world.routes) {
    for (const leg of r.legs) {
      const pts = leg.tab.pts
      for (let i = 0; i < pts.length; i++) {
        const fromEnd = Math.min(leg.tab.cum[i], leg.tab.length - leg.tab.cum[i])
        if (r.kind === 'sea')
          assert.ok(
            world.terrain.raw(pts[i][0], pts[i][1]) < -3.5,
            `${r.id} is afloat ${fromEnd | 0} m from a quay`,
          )
        else if (fromEnd > 160)
          assert.ok(pts[i][1] - world.terrain.height(pts[i][0], pts[i][2]) > 30, `${r.id} clears the ground`)
      }
    }
  }
})

test('the route network reaches every realm from Wellcross', () => {
  const seen = new Set(['wellcross'])
  let grew = true
  while (grew) {
    grew = false
    for (const r of world.routes) {
      if (r.requires) continue
      for (const [a, b] of [
        [r.from, r.to],
        [r.to, r.from],
      ])
        if (seen.has(a) && !seen.has(b)) (seen.add(b), (grew = true))
    }
  }
  const realms = new Set([...seen].map((id) => world.townById[id].realm))
  for (const R of world.realms) if (R.id !== 'moot') assert.ok(realms.has(R.id), `${R.id} is reachable`)
})

test('vessel timetables are continuous and dock at both ends', () => {
  for (const r of world.routes) {
    let prev = vesselPose(r, 0, {})
    let docked = new Set()
    for (let t = 1; t < r.cycle * 1.05; t += 1) {
      const p = vesselPose(r, t, {})
      const jump = Math.hypot(p.x - prev.x, p.z - prev.z)
      assert.ok(jump < r.speed * 1.2 + 5, `${r.id} moves smoothly at ${t}s (${jump.toFixed(1)} m)`)
      if (p.phase === 'docked') docked.add(p.at)
      prev = p
    }
    assert.deepEqual([...docked].sort(), [r.from, r.to].sort())
    const d = nextDeparture(r, r.from, 0)
    assert.ok(d.in >= 0 && d.in <= r.cycle)
  }
})

test('people, objects and gathering spots are all placed', () => {
  for (const n of world.npcs.filter((n) => !n.captain))
    assert.ok(Number.isFinite(n.x) && Number.isFinite(n.y), n.id)
  for (const o of world.objects) assert.ok(Number.isFinite(o.x) && o.y > -1, o.id)
  for (const R of world.realms.filter((r) => r.id !== 'moot')) {
    assert.ok(
      world.nodes.filter((n) => n.realm === R.id && n.kind === 'herb').length >= 20,
      `${R.id} has herbs`,
    )
  }
  assert.ok(world.nodes.filter((n) => n.item === 'obsidian').length >= 8)
  assert.ok(world.nodes.filter((n) => n.item === 'salt_crystal').length >= 8)
  for (const z of world.zones) assert.ok(z.spawns.length >= 2, `${z.id} has spawns`)
})

test('piers, stages and bridges are walkable', () => {
  const pier = world.surfaces.find((s) => s.kind === 'pier')
  assert.ok(onSurface(pier, pier.x, pier.z))
  assert.ok(Math.abs(world.groundAt(pier.x, pier.z, pier.y) - pier.y) < 0.01)
  assert.ok(world.surfaces.some((s) => s.kind === 'stage'))
  assert.ok(world.surfaces.some((s) => s.kind === 'bridge'))
})

test('every quest refers to people, places, items and creatures that exist', () => {
  for (const q of chronicle.quests) {
    if (q.giver) assert.ok(world.npcById[q.giver], `${q.id} giver`)
    for (const r of q.requires || []) assert.ok(world.quests[r], `${q.id} requires ${r}`)
    for (const st of q.steps) {
      const g = st.goal
      if (g.npc) assert.ok(world.npcById[g.npc], `${q.id}: ${g.npc}`)
      if (g.object) assert.ok(world.objectById[g.object], `${q.id}: ${g.object}`)
      for (const o of g.objects || []) assert.ok(world.objectById[o], `${q.id}: ${o}`)
      if (g.item) assert.ok(data.items[g.item], `${q.id}: ${g.item}`)
      if (g.creature) assert.ok(data.creatures[g.creature], `${q.id}: ${g.creature}`)
      if (g.place) assert.ok(world.places[g.place], `${q.id}: ${g.place}`)
      for (const k of Object.keys({ ...st.give, ...st.take })) assert.ok(data.items[k], `${q.id}: ${k}`)
      if (st.alt) assert.ok(world.npcById[st.alt.npc])
    }
  }
  const mains = chronicle.quests.filter((q) => q.kind === 'main').map((q) => q.realm)
  for (const R of world.realms) assert.ok(mains.includes(R.id), `the chronicle visits ${R.id}`)
})

// Play the whole chronicle through the rules, step by step, the way the interface does.
function playQuest(game, id, choice = 0) {
  let guard = 0
  while (game.qs(id)?.state === 'active' && guard++ < 20) {
    const st = game.step(id)
    const g = st.goal
    if (g.type === 'talk' || g.type === 'deliver') {
      if (g.type === 'deliver' && game.count(g.item) < (g.count || 1)) game.give(g.item, g.count || 1)
      const topic = game.questTopics(g.npc).find((t) => t.quest.id === id && t.kind === 'advance')
      assert.ok(topic, `${id}: ${g.npc} offers the step`)
      const r = game.advance(id, st.choice ? choice : null)
      assert.ok(r.ok, `${id}: ${st.text} ${r.why || ''}`)
    } else if (g.type === 'use') {
      if (st.take) for (const [k, n] of Object.entries(st.take)) if (game.count(k) < n) game.give(k, n)
      if (g.skill && game.p.skills[g.skill[0]] < g.skill[1]) {
        game.p.coin += 100
        const r = game.advance(id, null, true)
        assert.ok(r.ok, `${id}: alternative works`)
        continue
      }
      for (const o of g.objects || [g.object]) {
        const r = game.useObject(o, st.choice ? choice : null)
        assert.ok(r.ok || r.partial, `${id}: using ${o} (${r.why || ''})`)
      }
    } else if (g.type === 'collect') {
      game.give(g.item, g.count)
    } else if (g.type === 'slay') {
      for (let i = 0; i < g.count; i++) game.kill(g.creature, g.realm || st.realm || 'rillmarch', null)
    } else if (g.type === 'reach') {
      const p = world.places[g.place]
      game.p.x = p.x
      game.p.z = p.z
      game.checkReach()
    }
  }
  assert.equal(game.qs(id)?.state, 'done', `${id} completes`)
}

test('the chronicle can be played from Wellcross to the Moot Stone', () => {
  const game = new Game(world)
  assert.equal(game.qs('main_prologue').state, 'active')
  playQuest(game, 'main_prologue')
  for (const id of ['main_wells', 'main_salt', 'main_forge', 'main_winds', 'main_oases', 'main_lanterns']) {
    assert.equal(game.qs(id)?.state, 'active', `${id} opens after the prologue`)
  }
  for (const [i, id] of [
    'main_wells',
    'main_salt',
    'main_forge',
    'main_winds',
    'main_oases',
    'main_lanterns',
  ].entries())
    playQuest(game, id, i % 2)
  for (const seal of ['seal_wells', 'seal_salt', 'seal_forge', 'seal_winds', 'seal_oases', 'seal_lanterns'])
    assert.equal(game.count(seal), 1, seal)
  assert.equal(game.qs('main_moot').state, 'active')
  playQuest(game, 'main_moot', 1)
  assert.ok(game.s.flags.amended)
  assert.ok(game.events.some((e) => e.type === 'finale'))
  assert.ok(game.p.level >= 5, `the runner levels up (${game.p.level})`)
})

test('the Moot ferry refuses boarding until the runner presents the six seals to Iselde', () => {
  const game = new Game(world)
  playQuest(game, 'main_prologue')
  const finale = world.quests.main_moot
  assert.equal(finale.requires.length, 6)
  for (const id of finale.requires) {
    assert.equal(game.qs(finale.id), undefined, 'the finale must wait for all six quests')
    playQuest(game, id)
  }

  // Repeat the same walk from the real gangway at the same point in the ferry timetable.
  const ferry = world.routeById.moot_ferry
  const controller = new Controller(world, game)
  game.s.t += nextDeparture(ferry, 'wellcross', game.s.t).in + ferry.cycle - ferry.dwell / 2
  const poses = controller.vesselPoses(game.s.t)
  const ship = poses.find((v) => v.route === ferry && v.at === 'wellcross')
  assert.ok(ship, 'the ferry is moored at Wellcross')
  const distance = (p) => Math.hypot(ship.x - p.x, ship.z - p.z)
  const ramp = world.plans.wellcross.surfaces
    .filter((s) => s.kind === 'gangway')
    .sort((a, b) => distance(a) - distance(b))[0]
  assert.ok(ramp, 'Wellcross has a gangway')
  const towardShip = { x: (ship.x - ramp.x) / distance(ramp), z: (ship.z - ramp.z) / distance(ramp) }
  function stepAboard() {
    Object.assign(game.p, { x: ramp.x, y: ramp.y, z: ramp.z })
    const before = game.events.length
    for (let i = 0; i < 60 && game.events.length === before; i++) {
      controller.update(1 / 60, { x: 0, y: 1 }, towardShip, poses)
    }
    assert.ok(game.events[before], 'walking down the gangway triggers the boarding check')
    return game.events[before]
  }

  assert.equal(ferry.requires, 'moot_open')
  assert.ok(!game.s.flags[ferry.requires])
  const refusal = stepAboard()
  assert.equal(refusal.type, 'message')
  assert.match(refusal.text, /six seals/)
  assert.equal(game.s.onboard, null)
  const topic = game.questTopics('iselde_varr').find((t) => t.quest.id === finale.id && t.kind === 'advance')
  assert.ok(topic, 'Iselde accepts the sealed Charter')
  assert.ok(game.advance(topic.quest.id).ok)
  assert.equal(game.s.flags[ferry.requires], true)
  assert.equal(stepAboard().type, 'board')
  assert.equal(game.s.onboard.route, ferry.id)
})

test('every side quest can be offered, taken and finished', () => {
  const game = new Game(world)
  playQuest(game, 'main_prologue')
  for (const q of chronicle.quests.filter((q) => q.kind === 'side')) {
    const topic = game.questTopics(q.giver).find((t) => t.kind === 'offer' && t.quest.id === q.id)
    assert.ok(topic, `${q.giver} offers ${q.id}`)
    game.startQuest(q.id)
    playQuest(game, q.id)
  }
})

test('training spends learning points and coin, within each trainer’s limit', () => {
  const game = new Game(world)
  const corvin = world.npcById.corvin_hale
  game.p.lp = 30
  game.p.coin = 1000
  const before = game.p.attrs.str
  assert.ok(game.trainAttr(corvin, 'str').ok)
  assert.equal(game.p.attrs.str, before + 1)
  assert.equal(game.p.lp, 29)
  assert.equal(game.trainAttr(corvin, 'ins').ok, false)
  game.p.attrs.str = 60
  assert.equal(game.trainAttr(corvin, 'str').ok, false)
  assert.ok(game.learn(corvin, 'blade').ok)
  assert.equal(game.p.skills.blade, 1)
  assert.ok(xpForLevel(2) > xpForLevel(1))
})

test('lethal damage holds at zero through combat ticks and revives once at the last safe town', () => {
  const game = new Game(world)
  game.visit(world.townById.hoarhaven.realm, 'hoarhaven')
  game.p.sp = 0
  game.hurt(game.p.hp, false)
  assert.equal(game.hurt(5, false), 0)
  assert.equal(game.events.filter((e) => e.type === 'down').length, 1)
  assert.equal(game.use('healing_draught'), false)
  assert.equal(game.count('healing_draught'), 2)
  game.gainXp(xpForLevel(1))
  for (let i = 0; i < 144; i++) game.tick(1 / 60, false, false, true)
  assert.equal(game.p.hp, 0)
  game.tick(0.11)
  const home = world.spawnPoint('hoarhaven', 'plaza')
  for (const axis of ['x', 'y', 'z']) assert.equal(game.p[axis], home[axis])
  assert.equal(game.p.hp, Math.round(game.maxHp() * 0.6))
  assert.equal(game.p.sp, game.maxSp())
  assert.equal(game.downTime, 0)
  const hp = game.p.hp
  game.tick(3)
  assert.ok(game.p.hp > hp, 'ordinary regeneration resumes after recovery')
})

test('a save at zero HP can recover without replaying a damage event', () => {
  const game = new Game(world)
  game.s.onboard = { route: 'northern_packet', ship: 0, lx: 0, lz: 0, ly: 0, yaw: 0 }
  game.hurt(200, false)
  const restored = new Game(world, readSave(game.serialize()))
  assert.equal(restored.events.length, 0)
  restored.tick(2)
  assert.equal(restored.p.hp, 0)
  restored.tick(0.5)
  assert.equal(restored.s.onboard, null)
  assert.equal(restored.p.hp, 60)
  restored.hurt(100, false)
  restored.tick(0.1)
  assert.equal(restored.p.hp, 0, 'the next knockout starts with a fresh timer')
})

test('trade, crafting, gathering and saves work', () => {
  const game = new Game(world)
  const mabel = world.npcById.mabel_quill
  game.p.coin = 500
  assert.ok(game.buy(mabel, 'arming_sword').ok)
  assert.ok(game.use('arming_sword'))
  assert.equal(game.p.weapon, 'arming_sword')
  const coin = game.p.coin
  assert.ok(game.sell(mabel, 'healing_draught').ok)
  assert.ok(game.p.coin > coin)
  game.p.skills.alchemy = 1
  game.give('sunleaf', 2)
  assert.ok(game.craft('healing_draught').ok)
  const node = world.nodes.find((n) => n.kind === 'herb')
  assert.ok(game.pick(node.id))
  assert.equal(game.pick(node.id), false)
  const copy = readSave(game.serialize())
  assert.ok(copy)
  const again = new Game(world, copy)
  assert.equal(again.p.weapon, 'arming_sword')
  assert.equal(readSave('{"v":0}'), null)
})
test('both signatures and all six songs can be earned before the corresponding decisions', () => {
  const game = new Game(world),
    p = game.post
  const approach = (s) =>
    Object.assign(game.p, { x: s.x + 1.9 * Math.sin(s.yaw), z: s.z + 1.9 * Math.cos(s.yaw), y: s.y })
  playQuest(game, 'main_prologue')
  for (const id of ['rillford', 'millrest']) {
    approach(world.posts[id])
    assert.ok(p.work(id, 'time').ok)
  }
  playQuest(game, 'main_wells', 2)
  assert.ok(game.s.flags.wells_turn)
  for (const id of ['main_salt', 'main_forge', 'main_winds', 'main_oases', 'main_lanterns']) playQuest(game, id)
  for (const s of world.sites)
    if (s.kind === 'song' && !p.s.lines[s.realm + ':' + s.verse]) {
      approach(s)
      assert.ok(p.reach(s, s.notes).ok)
    }
  const copy = new Game(world, readSave(game.serialize(), world))
  assert.equal(copy.post.verseCount, 18)
  playQuest(copy, 'main_moot', 2)
  assert.ok(copy.events.some((e) => e.type === 'finale' && e.ending === 'common'))
  assert.ok(copy.s.flags.common)
})

test('declined third options do not consume the pending decision or change standing', () => {
  for (const [id, object] of [
    ['main_wells', 'rill_sluice'],
    ['main_moot', 'moot_stone'],
  ]) {
    const g = new Game(world)
    const step = world.quests[id].steps.findIndex((s) => s.choice)
    g.s.quests[id] = { state: 'active', step, count: 0, used: [] }
    const before = g.serialize()
    assert.ok(!g.useObject(object, 2).ok)
    assert.equal(g.serialize(), before)
    assert.ok(!g.useObject(object, -1).ok)
    assert.equal(g.serialize(), before)
    assert.ok(g.useObject(object, 0).ok)
  }
})
