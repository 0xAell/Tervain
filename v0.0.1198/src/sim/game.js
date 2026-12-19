// Game rules and state: the runner's attributes and training, inventory and trade, quests, standing, gathering,
// crafting and saves. No rendering here; the tests drive it directly.
import { CREW, GOODS, HOUSES } from '../data/houses.js'
import { balanced } from '../data/measures.js'
import { PostRoad } from './posts.js'
import { validLetters } from './letters.js'
import { settleRunner } from './grade.js'

export const SAVE_KEY = 'tervain.tidebound.save'

export const SAVE_FORMAT = 1
export const ATTRS = { str: 'Strength', dex: 'Dexterity', vig: 'Vigour', ins: 'Insight' }
export const SKILLS = {
  blade: {
    name: 'Blade',
    tiers: ['Novice', 'Adept', 'Master'],
    lp: [5, 10, 20],
    req: ['str', [15, 30, 50]],
    about: 'Each tier adds a fifth to your sword damage and a faster swing.',
  },
  guard: {
    name: 'Guard',
    tiers: ['Steady', 'Iron'],
    lp: [5, 10],
    req: ['vig', [15, 30]],
    about: 'A raised guard turns aside more of each blow for less stamina.',
  },
  hunting: {
    name: 'Hunting',
    tiers: ['Skinning', 'Trophies'],
    lp: [5, 10],
    req: ['dex', [12, 25]],
    about: 'Take pelts, hides and other trophies from what you kill.',
  },
  alchemy: {
    name: 'Alchemy',
    tiers: ['Draughts', 'Strong brews'],
    lp: [5, 10],
    req: ['ins', [15, 30]],
    about: 'Brew draughts at an alchemy table or still.',
  },
  smithing: {
    name: 'Smithing',
    tiers: ['Plain steel', 'Ember steel'],
    lp: [5, 10],
    req: ['str', [15, 35]],
    about: 'Forge blades at an anvil.',
  },
}
export const HERB_RESPAWN = 900
export const CREATURE_RESPAWN = 600
export const START_HOUR = 7.5

export const xpForLevel = (L) => (250 * L * (L + 1)) / 2
export const attrCost = (v) => (v < 30 ? 1 : v < 60 ? 2 : 3)

export function hourAt(t) {
  return (((START_HOUR + t / 60) % 24) + 24) % 24
}

export class Game {
  constructor(world, save = null) {
    this.world = world
    this.events = []
    this.downTime = 0
    this.s = save ? migrate(save) : this.fresh()
    if (save && !this.s.onboard) {
      if (!save.gradedRoads) settleRunner(world, this.s.player)
      world.sluice.restore(this.s.player)
    }
    this.s.gradedRoads = true
    this.post = new PostRoad(this)
    if (!save) this.autoStart()
  }

  fresh() {
    const a = this.world.spawnPoint(this.world.data.start.town, this.world.data.start.anchor)
    // A few steps in front of whoever keeps the anchor, facing them.
    const sx = a.x - Math.sin(a.yaw) * 2.9 - Math.cos(a.yaw) * 1.17
    const sz = a.z - Math.cos(a.yaw) * 2.9 + Math.sin(a.yaw) * 1.17
    const start = { x: sx, z: sz, y: this.world.groundAt(sx, sz, a.y), yaw: a.yaw }
    return {
      v: SAVE_FORMAT,
      t: 0,
      player: {
        x: start.x,
        y: start.y,
        z: start.z,
        yaw: start.yaw,
        hp: 100,
        sp: 95,
        level: 1,
        xp: 0,
        lp: 0,
        attrs: { str: 10, dex: 10, vig: 10, ins: 10 },
        skills: { blade: 0, guard: 0, hunting: 0, alchemy: 0, smithing: 0 },
        coin: 40,
        inv: { healing_draught: 2, worn_blade: 1 },
        weapon: 'worn_blade',
        home: this.world.data.start.town,
      },
      quests: {},
      flags: {},
      standing: Object.fromEntries(this.world.data.factions.map((f) => [f.id, 0])),
      picked: {},
      kills: {},
      seen: {},
      lore: {},
      visited: {},
      onboard: null,
    }
  }

  emit(type, data = {}) {
    this.events.push({ type, ...data })
  }

  get p() {
    return this.s.player
  }

  // ----- character -----
  maxHp() {
    return Math.round(60 + this.p.attrs.vig * 4 + (this.p.level - 1) * 8)
  }
  maxSp() {
    return Math.round(80 + this.p.attrs.dex * 1.5)
  }
  weapon() {
    return this.world.items[this.p.weapon] || this.world.items.worn_blade
  }
  damage() {
    const w = this.weapon()
    const a = this.p.attrs
    const finesse = w.dex ? a.dex * 0.45 : a.str * 0.5
    return (
      (this.post.s.partner === 'cinderholt' ? 3 : 0) +
      Math.round((w.damage + finesse) * (1 + this.p.skills.blade * 0.2))
    )
  }
  blockFactor() {
    return [0.5, 0.3, 0.15][this.p.skills.guard]
  }
  swingTime() {
    return 0.62 - this.p.skills.blade * 0.06
  }

  gainXp(n) {
    const p = this.p
    p.xp += n
    this.emit('xp', { n })
    while (p.xp >= xpForLevel(p.level)) {
      p.level++
      p.lp += 10
      if (p.hp > 0) p.hp = this.maxHp()
      this.emit('level', { level: p.level })
    }
  }

  canTrainAttr(trainer, attr) {
    const p = this.p
    if (p.hp <= 0) return { ok: false, why: 'You are unconscious' }
    const cap = trainer.trainer?.attributes?.[attr]
    if (!cap) return { ok: false, why: 'Not taught here' }
    const v = p.attrs[attr]
    if (v >= cap) return { ok: false, why: `${trainer.name} can teach no more than ${cap}` }
    const lp = attrCost(v)
    const coin = lp * 10
    if (p.lp < lp) return { ok: false, why: `Needs ${lp} learning point${lp > 1 ? 's' : ''}`, lp, coin }
    if (p.coin < coin) return { ok: false, why: `Needs ${coin} coin`, lp, coin }
    return { ok: true, lp, coin }
  }

  trainAttr(trainer, attr) {
    const c = this.canTrainAttr(trainer, attr)
    if (!c.ok) return c
    this.p.lp -= c.lp
    this.p.coin -= c.coin
    this.p.attrs[attr]++
    if (attr === 'vig') this.p.hp = Math.min(this.maxHp(), this.p.hp + 4)
    this.emit('trained', { what: ATTRS[attr], value: this.p.attrs[attr] })
    return c
  }

  canLearn(trainer, skill) {
    const p = this.p
    const cap = trainer.trainer?.skills?.[skill]
    const S = SKILLS[skill]
    const tier = p.skills[skill]
    if (!cap) return { ok: false, why: 'Not taught here' }
    if (tier >= cap)
      return {
        ok: false,
        why: tier >= S.tiers.length ? 'Mastered' : `${trainer.name} teaches up to ${S.tiers[cap - 1]}`,
      }
    const lp = S.lp[tier]
    const coin = (tier + 1) * 50
    const [attr, reqs] = S.req
    if (p.attrs[attr] < reqs[tier]) return { ok: false, why: `Needs ${ATTRS[attr]} ${reqs[tier]}`, lp, coin }
    if (p.lp < lp) return { ok: false, why: `Needs ${lp} learning points`, lp, coin }
    if (p.coin < coin) return { ok: false, why: `Needs ${coin} coin`, lp, coin }
    return { ok: true, lp, coin }
  }

  learn(trainer, skill) {
    const c = this.canLearn(trainer, skill)
    if (!c.ok) return c
    this.p.lp -= c.lp
    this.p.coin -= c.coin
    this.p.skills[skill]++
    this.emit('trained', { what: `${SKILLS[skill].name}: ${SKILLS[skill].tiers[this.p.skills[skill] - 1]}` })
    return c
  }

  // ----- inventory and trade -----
  count(item) {
    return this.p.inv[item] || 0
  }
  give(item, n = 1, quiet = false) {
    this.p.inv[item] = (this.p.inv[item] || 0) + n
    if (!quiet) this.emit('item', { item, n })
    this.checkCollect()
  }
  take(item, n = 1) {
    if (this.count(item) < n) return false
    this.p.inv[item] -= n
    if (this.p.inv[item] <= 0) delete this.p.inv[item]
    return true
  }
  priceFactor(npc) {
    const town = this.world.townById[npc.town]
    const st = town?.faction ? this.s.standing[town.faction] || 0 : 0
    return 1 - Math.max(-20, Math.min(20, st)) / 100 - (this.s.post.helped[npc.town] ? 0.08 : 0)
  }
  buyPrice(npc, item) {
    return Math.max(1, Math.round(this.world.items[item].value * this.priceFactor(npc)))
  }
  sellPrice(npc, item) {
    return Math.max(1, Math.round(this.world.items[item].value * 0.45 * (2 - this.priceFactor(npc))))
  }
  buy(npc, item) {
    const price = this.buyPrice(npc, item)
    if (this.p.coin < price) return { ok: false, why: 'Not enough coin' }
    this.p.coin -= price
    this.give(item, 1)
    return { ok: true, price }
  }
  sell(npc, item) {
    const it = this.world.items[item]
    if (!it || it.kind === 'quest' || it.kind === 'seal' || !it.value) return { ok: false, why: 'Not for sale' }
    if (item === this.p.weapon && this.count(item) <= 1) return { ok: false, why: 'You are wielding it' }
    if (!this.take(item, 1)) return { ok: false, why: 'You have none' }
    const price = this.sellPrice(npc, item)
    this.p.coin += price
    return { ok: true, price }
  }
  use(item) {
    const it = this.world.items[item]
    if (this.p.hp <= 0 || !it || !this.count(item)) return false
    if (it.kind === 'potion') {
      if (this.p.hp >= this.maxHp()) return false
      this.take(item)
      const before = this.p.hp
      this.p.hp = Math.min(this.maxHp(), before + it.heal + (this.post.s.partner === 'halcyra' ? 15 : 0))
      this.emit('healed', { n: Math.round(this.p.hp - before) })
      return true
    }
    if (it.kind === 'weapon') {
      if (it.str && this.p.attrs.str < it.str)
        return (this.emit('message', { text: `Needs Strength ${it.str}` }), false)
      if (it.dex && this.p.attrs.dex < it.dex)
        return (this.emit('message', { text: `Needs Dexterity ${it.dex}` }), false)
      this.p.weapon = item
      this.emit('message', { text: `${it.name} in hand` })
      return true
    }
    return false
  }

  craft(recipeId) {
    const r = this.world.data.recipes.find((x) => x.id === recipeId)
    if (!r) return { ok: false }
    const [skill, tier] = r.skill
    if (this.p.skills[skill] < tier)
      return { ok: false, why: `Needs ${SKILLS[skill].name} ${SKILLS[skill].tiers[tier - 1]}` }
    for (const [k, n] of Object.entries(r.inputs))
      if (this.count(k) < n) return { ok: false, why: `Needs ${n} ${this.world.items[k].name}` }
    for (const [k, n] of Object.entries(r.inputs)) this.take(k, n)
    this.give(r.output, 1)
    this.gainXp(15)
    return { ok: true }
  }

  // ----- gathering, lore and the world clock -----
  canPick(node) {
    const at = this.s.picked[node.id]
    return at == null || this.s.t - at > HERB_RESPAWN
  }
  pick(nodeId) {
    const node = this.world.nodeById[nodeId]
    if (!node || !this.canPick(node)) return false
    this.s.picked[nodeId] = this.s.t
    this.give(node.item, 1)
    this.gainXp(4)
    return true
  }
  readLore(id) {
    const st = this.world.loreStones.find((l) => l.id === id)
    if (!st) return null
    if (!this.s.lore[id]) {
      this.s.lore[id] = true
      this.gainXp(40)
    }
    return st.text
  }
  hour() {
    return hourAt(this.s.t)
  }

  // ----- quests -----
  quest(id) {
    return this.world.quests[id]
  }
  qs(id) {
    return this.s.quests[id]
  }
  active() {
    return Object.entries(this.s.quests)
      .filter(([, q]) => q.state === 'active')
      .map(([id]) => this.quest(id))
  }
  done(id) {
    return this.s.quests[id]?.state === 'done'
  }
  requirementsMet(q) {
    return (q.requires || []).every((r) => this.done(r))
  }
  startQuest(id, quiet = false) {
    const q = this.quest(id)
    if (!q || this.s.quests[id]) return false
    this.s.quests[id] = { state: 'active', step: 0, count: 0, used: [] }
    if (q.give) for (const [k, n] of Object.entries(q.give)) this.give(k, n, true)
    if (!quiet) this.emit('quest', { id, title: q.title, kind: q.kind })
    this.checkCollect()
    return true
  }
  autoStart() {
    for (const q of this.world.chronicle.quests)
      if (q.auto && !this.s.quests[q.id] && this.requirementsMet(q)) this.startQuest(q.id)
  }
  step(id) {
    const st = this.s.quests[id]
    if (!st || st.state !== 'active') return null
    return this.quest(id).steps[st.step]
  }

  // Talk topics this person offers for quests: steps to advance, deliveries, alternatives and new work.
  questTopics(npcId) {
    const out = []
    for (const q of this.active()) {
      const st = this.step(q.id)
      const g = st.goal
      if (g.type === 'talk' && g.npc === npcId) out.push({ kind: 'advance', quest: q, step: st })
      if (g.type === 'deliver' && g.npc === npcId && this.count(g.item) >= (g.count || 1))
        out.push({ kind: 'advance', quest: q, step: st })
      if (st.alt && st.alt.type === 'talk' && st.alt.npc === npcId)
        out.push({ kind: 'alt', quest: q, step: st })
    }
    for (const q of this.world.chronicle.quests) {
      if (q.auto || q.giver !== npcId || this.s.quests[q.id] || !this.requirementsMet(q)) continue
      out.push({ kind: 'offer', quest: q })
    }
    return out
  }

  // Can this step be completed now? Returns { ok } or { ok: false, why }.
  stepReady(id) {
    const st = this.step(id)
    if (!st) return { ok: false }
    if (st.take)
      for (const [k, n] of Object.entries(st.take))
        if (this.count(k) < n)
          return { ok: false, why: `You need ${n > 1 ? n + ' ' : ''}${this.world.items[k].name}` }
    if (st.goal.skill) {
      const [skill, tier] = st.goal.skill
      if (this.p.skills[skill] < tier)
        return {
          ok: false,
          why: `This needs ${SKILLS[skill].name}. ${st.alt ? 'Or ask ' + this.world.npcById[st.alt.npc].name + '.' : ''}`,
        }
    }
    return { ok: true }
  }

  // Finish the current step of a quest. If it asks for a choice, pass the option index.
  advance(id, choice = null, viaAlt = false) {
    const q = this.quest(id)
    const qs = this.s.quests[id]
    const st = this.step(id)
    if (!st) return { ok: false }
    if (st.choice && choice == null) return { ok: false, needChoice: st.choice }
    if (st.choice && (!Number.isInteger(choice) || !st.choice.options[choice]))
      return { ok: false, why: 'Choose one of the terms.' }
    const clause = st.choice?.options[choice]
    if (clause?.flag === 'wells_turn' && !this.post.witnessed)
      return { ok: false, why: 'Help the keepers at Rillford and Millrest to win both signatures.' }
    if (clause?.flag === 'common' && this.post.realmCount < 6)
      return { ok: false, why: 'Recover three verses from each shore first.' }
    if (viaAlt) {
      const cost = st.alt.coin || 0
      if (this.p.coin < cost) return { ok: false, why: `Needs ${cost} coin` }
      if (st.take)
        for (const [k, n] of Object.entries(st.take))
          if (this.count(k) < n) return { ok: false, why: `You need ${n} ${this.world.items[k].name}` }
      this.p.coin -= cost
    } else {
      const ready = this.stepReady(id)
      if (!ready.ok) return ready
    }
    if (st.goal.type === 'deliver') this.take(st.goal.item, st.goal.count || 1)
    if (st.take) for (const [k, n] of Object.entries(st.take)) this.take(k, n)
    if (st.give) for (const [k, n] of Object.entries(st.give)) this.give(k, n)
    if (st.reward) this.reward(st.reward)
    if (st.flag) this.s.flags[st.flag] = true
    let picked = null
    if (st.choice) {
      picked = st.choice.options[choice]
      if (picked.flag) this.s.flags[picked.flag] = true
      for (const [f, n] of Object.entries(picked.standing || {})) this.standing(f, n)
    }
    qs.step++
    qs.count = 0
    qs.used = []
    if (qs.step >= q.steps.length) {
      qs.state = 'done'
      this.reward(q.reward || {})
      this.emit('quest-done', { id, title: q.title, kind: q.kind })
      if (st.finale) this.emit('finale', { ending: picked?.flag })
      this.autoStart()
    } else {
      this.emit('quest-step', { id, title: q.title, text: q.steps[qs.step].text })
      this.checkCollect()
    }
    return { ok: true, picked }
  }

  reward(r) {
    if (r.coin) {
      this.p.coin += r.coin
      this.emit('coin', { n: r.coin })
    }
    if (r.items) for (const [k, n] of Object.entries(r.items)) this.give(k, n)
    if (r.lp) {
      this.p.lp += r.lp
      this.emit('lp', { n: r.lp })
    }
    for (const [f, n] of Object.entries(r.standing || {})) this.standing(f, n)
    if (r.xp) this.gainXp(r.xp)
  }

  standing(f, n) {
    this.s.standing[f] = Math.max(-100, Math.min(100, (this.s.standing[f] || 0) + n))
    this.emit('standing', { faction: f, n })
  }

  checkCollect() {
    for (const q of this.active()) {
      const st = this.step(q.id)
      if (st && st.goal.type === 'collect' && this.count(st.goal.item) >= st.goal.count) this.advance(q.id)
    }
  }

  // An object in the world was used. Returns what happened, for the UI to narrate.
  useObject(objectId, choice = null) {
    for (const q of this.active()) {
      const st = this.step(q.id)
      const g = st.goal
      if (g.type !== 'use') continue
      if (g.objects) {
        if (!g.objects.includes(objectId)) continue
        const qs = this.s.quests[q.id]
        if (qs.used.includes(objectId)) return { done: true, text: 'Already lit.' }
        qs.used.push(objectId)
        qs.count = qs.used.length
        this.emit('progress', { id: q.id, n: qs.count, of: g.count })
        if (qs.count >= g.count) this.advance(q.id)
        return { ok: true, quest: q, partial: true }
      }
      if (g.object !== objectId) continue
      const ready = this.stepReady(q.id)
      if (!ready.ok) return { ok: false, why: ready.why }
      if (st.choice && choice == null) return { ok: false, needChoice: st.choice, quest: q, step: st }
      const r = this.advance(q.id, choice)
      return { ...r, quest: q, step: st }
    }
    return { ok: false, idle: true }
  }

  slain(type, realm) {
    for (const q of this.active()) {
      const st = this.step(q.id)
      const g = st.goal
      if (g.type !== 'slay' || g.creature !== type) continue
      if (g.realm && g.realm !== realm) continue
      const qs = this.s.quests[q.id]
      qs.count++
      this.emit('progress', { id: q.id, n: qs.count, of: g.count })
      if (qs.count >= g.count) this.advance(q.id)
    }
  }

  // Loot and experience for a kill.
  kill(type, realm, key) {
    const c = this.world.creatureTypes[type]
    if (key) this.s.kills[key] = this.s.t
    this.gainXp(c.xp)
    for (const [item, n, need] of c.loot) if (this.p.skills.hunting >= need) this.give(item, n)
    this.slain(type, realm)
  }

  checkReach() {
    for (const q of this.active()) {
      const st = this.step(q.id)
      if (st.goal.type !== 'reach') continue
      const p = this.world.places[st.goal.place]
      if (Math.hypot(p.x - this.p.x, p.z - this.p.z) < (st.goal.radius || 60)) this.advance(q.id)
    }
  }

  // Where the current step of a quest points: a person, an object, a place, a hunting ground or the nearest node.
  target(id) {
    const st = this.step(id)
    if (!st) return null
    const g = st.goal
    const W = this.world
    if (g.type === 'talk' || g.type === 'deliver') return this.npcPos(g.npc)
    if (g.type === 'use' && g.object) return W.objectById[g.object]
    if (g.type === 'use' && g.objects) {
      const used = this.s.quests[id].used
      const left = g.objects.filter((o) => !used.includes(o)).map((o) => W.objectById[o])
      return nearest(left, this.p)
    }
    if (g.type === 'reach') return W.places[g.place]
    if (g.type === 'slay') {
      const zones = W.zones.filter((z) => z.type === g.creature && (!g.realm || z.realm === g.realm))
      return nearest(zones, this.p)
    }
    if (g.type === 'collect') {
      const nodes = W.nodes.filter((n) => n.item === g.item && this.canPick(n))
      return nearest(nodes, this.p)
    }
    return null
  }

  npcPos(id) {
    const n = this.world.npcById[id]
    return n ? { x: n.x, y: n.y, z: n.z, name: n.name } : null
  }

  tracked() {
    const a = this.active()
    if (this.s.track && a.find((q) => q.id === this.s.track)) return this.quest(this.s.track)
    return a.find((q) => q.kind === 'main') || a[0] || null
  }

  // ----- life and death -----
  hurt(n, blocking) {
    if (this.p.hp <= 0) return 0
    let dmg = n
    blocking = !!blocking && this.p.sp > 0
    if (blocking) {
      dmg = Math.round(n * this.blockFactor())
      this.p.sp = Math.max(0, this.p.sp - n * 1.1)
    }
    this.p.hp -= dmg
    this.emit('hurt', { n: dmg, blocked: blocking })
    if (this.p.hp <= 0) {
      this.p.hp = 0
      this.emit('down')
    }
    return dmg
  }

  revive() {
    this.downTime = 0
    const home = this.world.spawnPoint(this.p.home, 'plaza')
    Object.assign(this.p, {
      x: home.x,
      y: home.y,
      z: home.z,
      hp: Math.round(this.maxHp() * 0.6),
      sp: this.maxSp(),
    })
    this.s.onboard = null
    this.emit('message', { text: `You come round in ${this.world.townById[this.p.home].name}.` })
  }

  tick(dt, sprinting = false, blocking = false, inCombat = false) {
    this.s.t += dt
    const p = this.p
    // Zero HP is a knockout, including when a save resumes mid-fall. Ordinary
    // regeneration must not cancel the fade before the trip home completes.
    if (p.hp <= 0) {
      this.downTime += dt
      if (this.downTime >= 2.5) this.revive()
      return
    }
    const regen = inCombat ? 0.15 : 1.2 + p.attrs.vig * 0.03
    p.hp = Math.min(this.maxHp(), p.hp + regen * dt)
    if (!sprinting && !blocking) p.sp = Math.min(this.maxSp(), p.sp + 14 * dt)
    if (sprinting) p.sp = Math.max(0, p.sp - (inCombat ? 12 : 0.7) * dt)
  }

  visit(realmId, townId) {
    const first = realmId && !this.s.visited[realmId]
    if (realmId) this.s.visited[realmId] = true
    if (townId) {
      const T = this.world.townById[townId]
      if (T.kind !== 'outpost' && T.realm !== 'moot') this.p.home = townId
      if (!this.s.visited['town:' + townId]) {
        this.s.visited['town:' + townId] = true
        this.gainXp(20)
      }
    }
    return first
  }

  serialize() {
    return JSON.stringify(this.s)
  }
}

function nearest(list, p) {
  let best = null
  let bd = Infinity
  for (const o of list) {
    const d = Math.hypot(o.x - p.x, o.z - p.z)
    if (d < bd) {
      bd = d
      best = o
    }
  }
  return best
}

function record(value) {
  return !!value && typeof value === 'object' && !Array.isArray(value)
}
const numbers = (o, keys) => record(o) && keys.every((k) => Number.isFinite(o[k]))

export function readSave(text, world) {
  try {
    const s = JSON.parse(text)
    if (!s || s.v !== SAVE_FORMAT || !Number.isFinite(s.t) || s.t < 0) return null
    const p = s.player,
      post = s.post
    if (
      !numbers(p, ['x', 'y', 'z', 'yaw', 'hp', 'sp', 'level', 'xp', 'lp', 'coin']) ||
      p.level < 1 ||
      !numbers(p.attrs, Object.keys(ATTRS)) ||
      !numbers(p.skills, Object.keys(SKILLS)) ||
      !record(p.inv) ||
      !record(s.quests) ||
      !record(s.standing)
    )
      return null
    if (world && (!Object.hasOwn(world.townById, p.home) || !Object.hasOwn(world.items, p.weapon))) return null
    for (const [id, q] of Object.entries(s.quests)) {
      if (
        !q ||
        !Array.isArray(q.used) ||
        !Number.isInteger(q.step) ||
        q.step < 0 ||
        !['active', 'done'].includes(q.state)
      )
        return null
      if (
        world &&
        (!Object.hasOwn(world.quests, id) || (q.state === 'active' && !world.quests[id].steps[q.step]))
      )
        return null
    }
    if (s.onboard) {
      const o = s.onboard
      if (
        !numbers(o, ['lx', 'lz', 'ly', 'yaw']) ||
        !Number.isInteger(o.ship) ||
        (world && !world.routeById[o.route]?.ships?.[o.ship])
      )
        return null
    }
    if (s.waypoint && !numbers(s.waypoint, ['x', 'z'])) return null
    if (
      !record(post) ||
      !validLetters(s) ||
      !Array.isArray(post.holds) ||
      !Number.isFinite(post.bells) ||
      !['helped', 'crew', 'lines', 'completed', 'stock', 'leads', 'landmarks'].every((k) => record(post[k]))
    )
      return null
    if (
      post.stamps !== undefined &&
      (!record(post.stamps) ||
        Object.entries(post.stamps).some(
          ([id, mask]) => !Object.hasOwn(HOUSES, id) || !post.helped[id] || !balanced(id, mask),
        ))
    )
      return null
    if (
      post.proofs !== undefined &&
      (!record(post.proofs) ||
        Object.entries(post.proofs).some(
          ([good, proof]) =>
            !record(proof) ||
            !post.stamps?.[proof.from] ||
            !Object.hasOwn(GOODS, good) ||
            HOUSES[proof.from]?.supply !== good ||
            HOUSES[proof.to]?.demand !== good,
        ))
    )
      return null
    if (post.partner !== null && (!Object.hasOwn(CREW, post.partner) || !post.crew[post.partner])) return null
    if (
      post.holds.some(
        (lot) =>
          !record(lot) ||
          !Object.hasOwn(GOODS, lot.good) ||
          !Object.hasOwn(HOUSES, lot.from) ||
          !Number.isFinite(lot.cost),
      )
    )
      return null
    return s
  } catch {
    return null
  }
}

function migrate(s) {
  // The old kit equipped a blade without putting it in the pack. Restore
  // just the equipped copy, so a sword that was sold stays sold.
  if (s.player.weapon === 'worn_blade') s.player.inv.worn_blade ??= 1
  s.flags ||= {}
  s.seen ||= {}
  s.lore ||= {}
  s.visited ||= {}
  s.picked ||= {}
  s.kills ||= {}
  return s
}
