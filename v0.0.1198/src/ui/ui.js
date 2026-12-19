// HUD, conversation, journal, character sheet, pack, trainers and traders.
import { downloadJourney } from './portable.js'
import { slots, byline } from '../sim/journal.js'
import { residentTopics } from '../sim/neighbours.js'
import { postBook, distance, metres, pin } from './postbook.js'
import { ATTRS, SKILLS, attrCost, xpForLevel } from '../sim/game.js'
import { nextDeparture, fmtTime } from '../sim/routes.js'
import { standingWord } from './chart.js'

const $ = (s, r = document) => r.querySelector(s)
const esc = (s) =>
  String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c])
const setText = (el, text) => {
  if (el.textContent !== text) el.textContent = text
}
const DIRS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']

export class UI {
  constructor(world, game, hooks) {
    this.world = world
    this.game = game
    this.hooks = hooks
    this.hud = $('#hud')
    this.dlg = $('#dialogue')
    this.panel = $('#panel')
    this.shop = $('#shop')
    this.shop.classList.add('shop')
    this.box = $('#letterbox')
    this.journalSel = null
    this.talk = null
    this.panel.addEventListener('click', (e) => this.panelClick(e))
    this.dlg.addEventListener('click', (e) => {
      const li = e.target.closest('li[data-i]')
      if (li) this.choose(+li.dataset.i)
      else if (this.talk?.queue?.length || this.talk?.waiting) this.continueLines()
    })
    this.shop.addEventListener('click', (e) => this.shopClick(e))
    this.lastBanner = ''
  }

  // ----- HUD -----
  updateHud(state) {
    const g = this.game
    const p = g.p
    setText($('.level', this.hud), 'Level ' + p.level)
    const hp = $('.bar.hp i', this.hud)
    hp.style.width = (p.hp / g.maxHp()) * 100 + '%'
    setText($('.bar.hp span', this.hud), `${Math.ceil(p.hp)} / ${g.maxHp()}`)
    $('.bar.sp i', this.hud).style.width = (p.sp / g.maxSp()) * 100 + '%'
    const prev = p.level > 1 ? xpForLevel(p.level - 1) : 0
    $('.bar.xp i', this.hud).style.width = ((p.xp - prev) / (xpForLevel(p.level) - prev)) * 100 + '%'
    const h = g.hour()
    const hh = Math.floor(h)
    const mm = Math.floor((h - hh) * 60)
    setText(
      $('.clock', this.hud),
      `${String(hh).padStart(2, '0')}:${String(mm).padStart(2, '0')} · Day ${Math.floor((g.s.t / 60 + 7.5) / 24) + 1}`,
    )
    const where = $('.where', this.hud)
    setText($('b', where), state.place)
    setText($('span', where), state.region)
    this.compass(state.camYaw, state.marks)
    this.tracker()
    const pr = $('.prompt', this.hud)
    if (this.prompt !== state.prompt) {
      this.prompt = state.prompt
      pr.hidden = !state.prompt
      pr.innerHTML = state.prompt ? `<kbd>E</kbd>${esc(state.prompt)}` : ''
    }
  }

  compass(yaw, marks) {
    const strip = $('.compass .strip', this.hud)
    // Percentage bearings avoid forcing a synchronous layout after every HUD update.
    const fov = Math.PI * 0.9
    const facing = Math.atan2(-Math.sin(yaw), Math.cos(yaw))
    const html = []
    const place = (ang, cls, text) => {
      // Bearing measured clockwise from north (-z).
      let d = ang - facing
      d = Math.atan2(Math.sin(d), Math.cos(d))
      if (Math.abs(d) > fov / 2) return
      html.push(`<span class="${cls}" style="left:${((0.5 + d / fov) * 100).toFixed(3)}%">${text}</span>`)
    }
    for (let i = 0; i < 8; i++) place((i / 8) * Math.PI * 2, i % 2 ? 'tick' : '', DIRS[i])
    for (let i = 0; i < 24; i++) if (i % 3) place((i / 24) * Math.PI * 2, 'tick', '·')
    for (const m of marks) place(m.bearing, 'mark ' + m.kind, m.icon)
    const markup = html.join('')
    if (this.compassHtml !== markup) strip.innerHTML = this.compassHtml = markup
  }

  tracker() {
    const g = this.game
    const q = g.tracked()
    const el = $('.tracker', this.hud)
    const mark = g.s.waypoint
    const pin = $('.roadpin', this.hud)
    pin.hidden = !mark
    if (mark) setText(pin, '▽  ' + mark.name + '  ·  ' + metres(distance(g.p, mark)))
    const belt = $('.satchel', this.hud)
    const doses = g.count('healing_draught') + g.count('strong_draught')
    const beltText = '<kbd>Q</kbd> Heal × ' + doses + ' <i></i> ' + g.p.coin + ' coin'
    if (this.beltText !== beltText) belt.innerHTML = this.beltText = beltText
    if (!q) {
      if (this.trackerHtml !== '') el.innerHTML = this.trackerHtml = ''
      return
    }
    const st = g.step(q.id)
    const qs = g.qs(q.id)
    let progress = ''
    if (st.goal.count && st.goal.type !== 'deliver')
      progress = ` (${st.goal.type === 'collect' ? Math.min(g.count(st.goal.item), st.goal.count) : qs.count}/${st.goal.count})`
    const others = g.active().filter((x) => x.id !== q.id).length
    const target = g.target(q.id)
    const dist = target ? metres(distance(g.p, target)) : ''
    const html = `<div class="q"><small>${q.kind === 'main' ? 'Charter' : 'Task'} ${q.chapter || ''} <i>${dist}</i></small><b>${esc(q.title)}</b><span>${esc(st.text)}${progress}</span>${others ? `<em>${others} more in your journal</em>` : ''}</div>`
    if (html !== this.trackerHtml) el.innerHTML = this.trackerHtml = html
  }

  feed(text, cls = '') {
    const f = $('.feed', this.hud)
    const d = document.createElement('div')
    d.className = cls
    d.textContent = text
    f.appendChild(d)
    while (f.children.length > 3) f.firstChild.remove()
    setTimeout(() => d.remove(), 4900)
  }

  banner(small, big, sub) {
    const key = small + big
    if (key === this.lastBanner) return
    this.lastBanner = key
    const b = $('.banner', this.hud)
    b.hidden = true
    void b.offsetWidth
    $('small', b).textContent = small
    $('b', b).textContent = big
    $('i', b).textContent = sub || ''
    b.hidden = false
    clearTimeout(this._bt)
    this._bt = setTimeout(() => (b.hidden = true), 6000)
  }

  // ----- conversation -----
  openTalk(npc) {
    this.talk = { npc, queue: [], after: null, waiting: false }
    this.dlg.hidden = false
    this.say('npc', npc.greeting || 'Well met.')
    this.showTopics()
  }

  speakerName(who) {
    const npc = this.talk.npc
    if (who === 'npc') return [npc.name, npc.title || '']
    if (who === 'you') return ['You', 'charter-runner']
    if (who === 'narrator') return ['', '']
    const other = this.world.npcById[who]
    return other ? [other.name, other.title || ''] : [who, '']
  }

  say(who, text) {
    const [name, title] = this.speakerName(who)
    $('.speaker b', this.dlg).textContent = name
    $('.speaker span', this.dlg).textContent = title
    const line = $('.line', this.dlg)
    line.textContent = text
    line.style.fontStyle = who === 'narrator' ? 'italic' : 'normal'
    this.hooks.speaker?.(who)
  }

  // Play a list of [who, text] lines, then run after().
  playLines(lines, after) {
    this.talk.queue = [...lines]
    this.talk.after = after
    this.continueLines()
  }

  continueLines() {
    const T = this.talk
    if (!T) return
    if (T.queue.length) {
      const [who, text] = T.queue.shift()
      this.say(who, text)
      T.waiting = true
      $('.topics', this.dlg).innerHTML = `<li data-i="-1" class="more"><kbd>Space</kbd>Continue</li>`
      this.topicList = [{ fn: () => this.continueLines() }]
      return
    }
    T.waiting = false
    const after = T.after
    T.after = null
    if (after) after()
    else this.showTopics()
  }

  setTopics(list) {
    this.topicList = list
    $('.topics', this.dlg).innerHTML = list
      .map((t, i) => `<li data-i="${i}" class="${t.cls || ''}"><kbd>${i + 1}</kbd>${esc(t.text)}</li>`)
      .join('')
  }

  choose(i) {
    if (i < 0) return this.continueLines()
    const t = this.topicList?.[i]
    if (t && !t.disabled) {
      this.hooks.click?.()
      t.fn()
    }
  }

  key(k) {
    if (!this.talk) return false
    if (k === ' ' || k === 'Enter') {
      if (this.talk.waiting) this.continueLines()
      return true
    }
    const n = k === '0' ? 10 : parseInt(k, 10)
    if (n >= 1 && n <= 10) {
      if (this.talk.waiting) this.continueLines()
      else this.choose(n - 1)
      return true
    }
    if (k === 'Escape') {
      this.closeTalk()
      return true
    }
    return false
  }

  showTopics() {
    const g = this.game
    const npc = this.talk.npc
    const W = this.world
    const list = []
    if (npc.neighbour) {
      for (const item of residentTopics(g, npc))
        list.push({ text: item.prompt, fn: () => this.playLines([['npc', item.answer]]) })
      const target = W.posts[npc.town]
      list.push({
        text: 'Mark ' + target.name + ' on my compass.',
        cls: 'quest',
        fn: () => {
          pin(g, target.id)
          this.feed('Post marked · ' + target.name)
          this.closeTalk()
        },
      })
      list.push({ text: 'Safe travels.', fn: () => this.closeTalk() })
      this.setTopics(list)
      return
    }
    for (const t of g.questTopics(npc.id)) {
      if (t.kind === 'advance')
        list.push({
          text: `${t.quest.title}: ${t.step.topic || stepTopic(t.step)}`,
          cls: 'quest',
          fn: () => this.runStep(t.quest, t.step),
        })
      if (t.kind === 'alt')
        list.push({
          text: `${t.quest.title}: ${t.step.alt.text || 'Is there another way?'}${t.step.alt.coin ? ` (${t.step.alt.coin} coin)` : ''}`,
          cls: 'quest',
          fn: () => this.runAlt(t.quest, t.step),
        })
      if (t.kind === 'offer')
        list.push({ text: `${t.quest.title} (new task)`, cls: 'quest', fn: () => this.offer(t.quest) })
    }
    if (npc.about) list.push({ text: 'Who are you?', fn: () => this.playLines([['npc', npc.about]]) })
    const town = W.townById[npc.town]
    if (town)
      list.push({ text: `Tell me about ${town.name}.`, fn: () => this.playLines([['npc', town.description]]) })
    const realm = W.realmById[npc.realm || town?.realm]
    if (realm?.rumors?.length)
      list.push({
        text: 'Any news?',
        fn: () => this.playLines([['npc', realm.rumors[Math.floor(Math.random() * realm.rumors.length)]]]),
      })
    const routes = npc.captain
      ? [W.routeById[npc.vessel]]
      : town
        ? W.routes.filter(
            (r) =>
              (r.from === town.id || r.to === town.id) &&
              (['pier', 'board', 'mast'].includes(npc.anchor) || npc.harbour),
          )
        : []
    if (routes.length)
      list.push({
        text: npc.captain ? 'Where are we bound?' : 'When does the next ship sail?',
        fn: () => this.playLines(routes.map((r) => ['npc', this.departureLine(r, npc)])),
      })
    if (npc.trainer) list.push({ text: 'Teach me.', fn: () => this.openTrainer(npc) })
    if (npc.trader) list.push({ text: 'Show me your wares.', fn: () => this.openTrader(npc) })
    list.push({ text: 'Farewell.', fn: () => this.closeTalk() })
    this.setTopics(list)
  }

  departureLine(r, npc) {
    const W = this.world
    const t = this.game.s.t
    if (npc.captain) {
      const pose = W.vessel(r.id, t, {}, npc.ship)
      if (pose.phase === 'docked') {
        const other = W.townById[pose.at === r.from ? r.to : r.from]
        return `We cast off for ${other.name} in ${fmtTime(pose.departsIn)}. Stay aboard and you'll be there in about ${fmtTime(r.legs[0].T)}.`
      }
      const dest = pose.leg === 0 ? r.B : r.A
      return `Bound for ${dest.name}. ${pose.eta ? `Landfall in about ${fmtTime(pose.eta)}.` : 'Soon enough.'} Press T to rest until we tie up.`
    }
    if (r.requires && !this.game.s.flags[r.requires])
      return `${r.name} needs the six seals. Present them to Iselde Varr at Wellcross Keep to release the Concord.`
    const here = npc.town
    const other = W.townById[r.from === here ? r.to : r.from]
    const nd = nextDeparture(r, here, t)
    const ship = r.ships[nd.ship]
    return nd.docked
      ? `The ${ship.name} is at the ${r.kind === 'sea' ? 'quay' : 'mast'} now, bound for ${other.name}. She leaves in ${fmtTime(nd.in)}.`
      : `${r.name} to ${other.name}: the ${ship.name} is due, and leaves in ${fmtTime(nd.in)}.`
  }

  offer(q) {
    const lines = q.offer || [['npc', q.summary]]
    this.playLines(lines, () =>
      this.setTopics([
        {
          text: 'I will do it.',
          cls: 'quest',
          fn: () => {
            this.game.startQuest(q.id)
            this.showTopics()
          },
        },
        { text: 'Not now.', fn: () => this.showTopics() },
      ]),
    )
  }

  runStep(q, st) {
    const g = this.game
    const ready = g.stepReady(q.id)
    if (!ready.ok) return this.playLines([['npc', ready.why]])
    this.playLines(st.lines || [], () => {
      if (st.choice) return this.askChoice(q, st)
      g.advance(q.id)
      this.showTopics()
    })
  }

  runAlt(q, st) {
    const r = this.game.advance(q.id, null, true)
    if (!r.ok) return this.playLines([['npc', r.why || 'Not like this.']])
    this.playLines(st.alt.lines || [['npc', 'Done. Go on, then.']])
  }

  askChoice(q, st, viaObject = null) {
    this.say('narrator', st.choice.prompt)
    this.setTopics(
      st.choice.options.map((o, i) => ({
        text:
          o.flag === 'wells_turn' && !this.game.post.witnessed
            ? 'Rotation · help Tabin in Rillford and Willa in Millrest first.'
            : o.flag === 'common' && this.game.post.realmCount < 6
              ? 'A seventh chair · recover all 18 verses first.'
              : o.text,
        cls:
          (o.flag === 'wells_turn' && !this.game.post.witnessed) ||
          (o.flag === 'common' && this.game.post.realmCount < 6)
            ? 'dim'
            : 'quest',
        fn: () => {
          const r = viaObject ? viaObject(i) : this.game.advance(q.id, i)
          if (!r.ok) {
            this.feed(r.why || 'You need more evidence.', 'bad')
            return r
          }
          if (o.lines) this.playLines(o.lines, () => this.afterChoice(viaObject))
          else this.afterChoice(viaObject)
          return r
        },
      })),
    )
  }

  afterChoice(viaObject) {
    if (viaObject) this.closeTalk()
    else this.showTopics()
  }

  // Using an object can also open a short scene with lines and a choice.
  objectScene(obj, step, choose) {
    this.talk = { npc: { name: obj.name, title: '' }, queue: [], after: null, waiting: false }
    this.dlg.hidden = false
    this.playLines(step.lines || [], () => {
      if (step.choice) this.askChoice(null, step, choose)
      else this.closeTalk()
    })
  }

  closeTalk() {
    this.talk = null
    this.dlg.hidden = true
    this.hooks.endTalk?.()
  }

  // ----- trainer and trader -----
  openTrainer(npc) {
    this.shopFor = { kind: 'trainer', npc }
    this.renderShop()
  }
  openTrader(npc) {
    this.shopFor = { kind: 'trader', npc }
    this.renderShop()
  }

  openCraft(station) {
    this.shopFor = {
      kind: 'craft',
      npc: {
        name: station.kind === 'smithy' ? 'Anvil' : 'Alchemy table',
        title: station.kind === 'smithy' ? 'Smithing' : 'Alchemy',
      },
      skill: station.kind === 'smithy' ? 'smithing' : 'alchemy',
    }
    this.renderShop()
  }

  renderShop() {
    const S = this.shopFor
    const g = this.game
    const W = this.world
    const npc = S.npc
    let body = ''
    if (S.kind === 'craft') {
      const list = W.data.recipes.filter((r) => r.skill[0] === S.skill)
      body = `<table>${list
        .map((r) => {
          const [skill, tier] = r.skill
          const have = g.p.skills[skill] >= tier
          const enough = Object.entries(r.inputs).every(([k, n]) => g.count(k) >= n)
          const needs = Object.entries(r.inputs)
            .map(([k, n]) => `${n} ${W.items[k].name} (${g.count(k)})`)
            .join(', ')
          return `<tr><td><b>${esc(W.items[r.output].name)}</b><div class="why">${have ? '' : 'Needs ' + SKILLS[skill].name + ': ' + SKILLS[skill].tiers[tier - 1] + '. '}${esc(needs)}</div></td><td><button data-act="craft" data-k="${r.id}" ${have && enough ? '' : 'disabled'}>Make</button></td></tr>`
        })
        .join('')}</table>`
    } else if (S.kind === 'trainer') {
      const T = npc.trainer
      const attrs = Object.entries(T.attributes || {})
      const skills = Object.entries(T.skills || {})
      body = `<div class="cols"><div><h3>Attributes</h3><table>${attrs
        .map(([a, cap]) => {
          const c = g.canTrainAttr(npc, a)
          return `<tr><td>${ATTRS[a]} <b>${g.p.attrs[a]}</b> <small>(to ${cap})</small><div class="why">${c.ok ? '' : esc(c.why)}</div></td><td class="n">${attrCost(g.p.attrs[a])} LP · ${attrCost(g.p.attrs[a]) * 10} c</td><td><button data-act="attr" data-k="${a}" ${c.ok ? '' : 'disabled'}>+1</button></td></tr>`
        })
        .join('')}</table></div><div><h3>Skills</h3><table>${skills
        .map(([k, cap]) => {
          const S = SKILLS[k]
          const tier = g.p.skills[k]
          const c = g.canLearn(npc, k)
          return `<tr><td>${S.name} <b>${tier ? S.tiers[tier - 1] : 'untrained'}</b><div class="why">${c.ok ? S.about : esc(c.why)}</div></td><td class="n">${tier < S.lp.length ? `${S.lp[tier]} LP · ${(tier + 1) * 50} c` : '—'}</td><td><button data-act="skill" data-k="${k}" ${c.ok ? '' : 'disabled'}>Learn ${tier < S.tiers.length ? S.tiers[Math.min(tier, cap - 1)] : ''}</button></td></tr>`
        })
        .join('')}</table></div></div>`
    } else {
      const stock = npc.trader.stock || []
      const mine = Object.keys(g.p.inv).filter(
        (k) => W.items[k] && W.items[k].value > 0 && W.items[k].kind !== 'quest' && W.items[k].kind !== 'seal',
      )
      body = `<div class="cols"><div><h3>${esc(npc.name)} sells</h3><table>${stock
        .map((k) => {
          const it = W.items[k]
          const price = g.buyPrice(npc, k)
          return `<tr><td>${esc(it.name)}<div class="why" style="color:#6a4a2a">${esc(it.about || '')}${it.damage ? ` · damage ${it.damage}` : ''}${it.heal ? ` · heals ${it.heal}` : ''}</div></td><td class="n">${price} c</td><td><button data-act="buy" data-k="${k}" ${g.p.coin >= price ? '' : 'disabled'}>Buy</button></td></tr>`
        })
        .join('')}</table></div><div><h3>Your pack</h3><table>${
        mine
          .map(
            (k) =>
              `<tr><td>${esc(W.items[k].name)} ×${g.count(k)}</td><td class="n">${g.sellPrice(npc, k)} c</td><td><button data-act="sell" data-k="${k}">Sell</button></td></tr>`,
          )
          .join('') || '<tr><td>Nothing to sell.</td></tr>'
      }</table></div></div>`
    }
    this.shop.hidden = false
    this.shop.innerHTML = `<div class="top"><h2>${esc(npc.name)} <small style="font-size:14px;color:#6a4a2a">${esc(npc.title || '')}</small></h2><span>Coin <b>${g.p.coin}</b> · Learning points <b>${g.p.lp}</b> <button data-act="shop-close">Done</button></span></div>${body}`
  }

  closeShop() {
    this.shop.hidden = true
    this.shopFor = null
  }
  shopClick(e) {
    const b = e.target.closest('[data-act]')
    if (!b) return
    const S = this.shopFor
    const k = b.dataset.k
    const g = this.game
    if (b.dataset.act === 'shop-close') return this.closeShop()
    if (b.dataset.act === 'attr') g.trainAttr(S.npc, k)
    if (b.dataset.act === 'skill') g.learn(S.npc, k)
    if (b.dataset.act === 'buy') g.buy(S.npc, k)
    if (b.dataset.act === 'sell') g.sell(S.npc, k)
    if (b.dataset.act === 'craft') g.craft(k)
    this.hooks.click?.()
    this.renderShop()
  }

  // ----- panels -----
  openPanel(tab) {
    this.panel.hidden = false
    this.tab = tab
    for (const b of this.panel.querySelectorAll('nav [data-tab]'))
      b.classList.toggle('on', b.dataset.tab === tab)
    for (const s of this.panel.querySelectorAll('section')) s.hidden = s.dataset.view !== tab
    if (tab === 'road') postBook(this)
    if (tab === 'journal') this.renderJournal()
    if (tab === 'character') this.renderCharacter()
    if (tab === 'pack') this.renderPack()
    if (tab === 'menu') this.renderMenu()
    this.hooks.panel?.(tab)
  }

  closePanel() {
    this.panel.hidden = true
    this.tab = null
    this.hooks.panel?.(null)
  }

  panelClick(e) {
    const tab = e.target.closest('[data-tab]')?.dataset.tab
    if (tab) return this.openPanel(tab)
    const el = e.target.closest('[data-act]')
    if (!el) return
    const act = el.dataset.act
    if (act === 'panel-close') this.closePanel()
    if (act === 'quest') {
      this.journalSel = el.dataset.k
      this.renderJournal()
    }
    if (act === 'track') {
      this.game.s.waypoint = null
      this.game.s.post.focus = null
      this.game.s.track = el.dataset.k
      this.renderJournal()
    }
    if (act === 'use') {
      this.game.use(el.dataset.k)
      this.renderPack()
    }
    if (act === 'export') {
      this.renderMenu(
        downloadJourney(this.game)
          ? 'Open the downloaded file from the title screen on another browser or device.'
          : 'Could not export this journey. Your saved games are unchanged.',
      )
      return
    }
    if (act === 'save')
      this.renderMenu(
        this.hooks.save() ? 'Saved in this browser.' : 'Could not save. Check your browser storage.',
      )
    if (act === 'bookmark' || act === 'restore') {
      const n = Number(el.dataset.k),
        j = this.hooks.journal
      if (act === 'bookmark') {
        if (j.folio(n, this.world) && !confirm('Replace bookmark ' + n + '?')) return
        this.renderMenu(
          j.bookmark(n, this.game) ? 'Saved to bookmark ' + n + '.' : 'Could not write that bookmark.',
        )
      } else if (confirm('Return to bookmark ' + n + '? Your rolling save will be replaced.')) {
        if (j.restore(n, this.world)) this.hooks.load()
        else this.renderMenu('Could not open that bookmark.')
      }
    }
    if (act === 'load') this.hooks.load()
    if (act === 'restart') this.hooks.restart()
  }

  renderJournal() {
    const g = this.game
    const W = this.world
    const all = Object.keys(g.s.quests).map((id) => W.quests[id])
    const sel = W.quests[this.journalSel] || g.tracked() || all[0]
    const order = (q) => (g.done(q.id) ? 2 : 0) + (q.kind === 'main' ? 0 : 1)
    const list = all.sort((a, b) => order(a) - order(b))
    let detail = '<p>No quests yet.</p>'
    if (sel) {
      const qs = g.qs(sel.id)
      const steps = sel.steps.slice(0, qs.state === 'done' ? sel.steps.length : qs.step + 1)
      const R = W.realmById[sel.realm]
      detail = `<small>${sel.kind === 'main' ? `Chronicle · ${sel.chapter === 'Prologue' || sel.chapter === 'Finale' ? sel.chapter : 'Chapter ' + sel.chapter}` : 'Side task'} · ${R ? R.name : ''}</small><h2>${esc(sel.title)}</h2><p>${esc(sel.summary || '')}</p><ul class="steps">${steps.map((s, i) => `<li class="${i < qs.step || qs.state === 'done' ? 'done' : ''}">${esc(s.text)}</li>`).join('')}</ul>${qs.state === 'active' ? `<button data-act="track" data-k="${sel.id}" ${g.tracked()?.id === sel.id ? 'disabled' : ''}>${g.tracked()?.id === sel.id ? 'Tracked' : 'Track this'}</button>` : '<p><b>Done.</b></p>'}`
    }
    const lore = W.loreStones.filter((l) => g.s.lore[l.id])
    this.panel.querySelector('[data-view=journal]').innerHTML =
      `<div class="journal"><div><h3>Quests</h3><ul>${list
        .map(
          (q) =>
            `<li data-act="quest" data-k="${q.id}" class="${q === sel ? 'on' : ''} ${g.done(q.id) ? 'done' : ''}"><small>${q.kind === 'main' ? 'Chronicle' : 'Task'}</small>${esc(q.title)}</li>`,
        )
        .join(
          '',
        )}</ul><h3>Stones read</h3>${lore.length ? lore.map((l) => `<p class="lore">${esc(l.text)}</p>`).join('') : '<p>None yet. Look for carved stones by the wells.</p>'}</div><div>${detail}</div></div>`
  }

  renderCharacter() {
    const g = this.game
    const p = g.p
    const W = this.world
    const rows = (o) =>
      Object.entries(o)
        .map(([k, v]) => `<tr><td>${k}</td><td>${v}</td></tr>`)
        .join('')
    const st = Object.entries(g.s.standing)
      .filter(([f]) => W.factions[f])
      .map(
        ([f, n]) =>
          `<tr><td>${esc(W.factions[f].name)}<br><small>${esc(W.realmById[W.factions[f].realm]?.name || '')}</small></td><td>${standingWord(n)} (${n > 0 ? '+' : ''}${n})</td></tr>`,
      )
      .join('')
    const w = g.weapon()
    this.panel.querySelector('[data-view=character]').innerHTML =
      `<div class="sheet"><div><h2>The charter-runner</h2><table>${rows({
        Level: p.level,
        Experience: `${p.xp} / ${xpForLevel(p.level)}`,
        'Learning points': p.lp,
        Coin: p.coin,
        Health: `${Math.ceil(p.hp)} / ${g.maxHp()}`,
        Stamina: `${Math.ceil(p.sp)} / ${g.maxSp()}`,
      })}</table><h3>Attributes</h3><table>${Object.entries(ATTRS)
        .map(([k, n]) => `<tr><td>${n}</td><td>${p.attrs[k]}</td></tr>`)
        .join('')}</table><h3>Skills</h3><table>${Object.entries(SKILLS)
        .map(([k, S]) => `<tr><td>${S.name}</td><td>${p.skills[k] ? S.tiers[p.skills[k] - 1] : '—'}</td></tr>`)
        .join(
          '',
        )}</table><h3>In hand</h3><table>${rows({ Weapon: w.name, Damage: g.damage(), 'Guard lets through': Math.round(g.blockFactor() * 100) + '%' })}</table></div><div><h3>Standing</h3><table>${st}</table><h3>Shores visited</h3><p>${
        W.realms
          .filter((R) => g.s.visited[R.id])
          .map((R) => R.name)
          .join(', ') || 'None yet.'
      }</p></div></div>`
  }

  renderPack() {
    const g = this.game
    const W = this.world
    const items = Object.entries(g.p.inv).filter(([k]) => W.items[k])
    this.panel.querySelector('[data-view=pack]').innerHTML =
      `<h2>Pack</h2><p>Coin: <b>${g.p.coin}</b></p><div class="pack">${items
        .map(([k, n]) => {
          const it = W.items[k]
          const usable = it.kind === 'potion' || it.kind === 'weapon'
          return `<div class="item ${usable ? 'use' : ''} ${g.p.weapon === k ? 'wield' : ''}" ${usable ? `data-act="use" data-k="${k}"` : ''}><b>${esc(it.name)} ${n > 1 ? '×' + n : ''}</b><span>${esc(it.about || '')}${it.damage ? ` Damage ${it.damage}.` : ''}${it.heal ? ` Heals ${it.heal}.` : ''}${usable ? (it.kind === 'weapon' ? (g.p.weapon === k ? ' In hand.' : ' Click to wield.') : ' Click to drink.') : ''}</span></div>`
        })
        .join('')}</div>`
  }

  renderMenu(message = '') {
    const bookmarks = slots
      .map((n) => {
        const entry = this.hooks.journal.folio(n, this.world)
        return (
          '<div class="bookmark"><span><b>' +
          n +
          '</b> ' +
          (entry ? esc(byline(entry, this.world)) : 'Empty bookmark') +
          '</span>' +
          '<button data-act="bookmark" data-k="' +
          n +
          '">Write</button>' +
          '<button data-act="restore" data-k="' +
          n +
          '" ' +
          (entry ? '' : 'disabled') +
          '>Read</button></div>'
        )
      })
      .join('')
    const q = this.hooks.quality()
    const v = this.hooks.volumes()
    this.panel.querySelector('[data-view=menu]').innerHTML = `<div class="menu"><div><h2>Journey</h2>
      <p class="notice" role="status">${esc(message)}</p>
      <div class="saveactions">
      <button data-act="save">Save now</button>
      <button data-act="export">Download save</button>
      <button data-act="load">Return to title</button></div>
      <p>Travel and a two-minute timer update your rolling save. Download a copy to travel between the web and offline editions.</p>
      <h3>Bookmarks</h3>${bookmarks}<p>Write before a choice. Your bookmarks stay in this browser, even when you start over.</p>
      </div><div class="options"><h2>Settings</h2>
      <label>Picture quality <select data-set="quality">${['low', 'medium', 'high'].map((k) => `<option ${q === k ? 'selected' : ''}>${k}</option>`).join('')}</select></label>
      <label>Master volume <input type="range" min="0" max="1" step="0.05" value="${v.master}" data-set="master"></label>
      <label>Music <input type="range" min="0" max="1" step="0.05" value="${v.music}" data-set="music"></label>
      <label>World sounds <input type="range" min="0" max="1" step="0.05" value="${v.world}" data-set="world"></label>
      <button data-act="restart">Start a new chronicle</button>
      </div></div>`
    for (const el of this.panel.querySelectorAll('[data-set]'))
      el.addEventListener('input', () => this.hooks.setting(el.dataset.set, el.value))
  }

  letterbox(text) {
    this.box.hidden = text == null
    if (text != null) $('p', this.box).textContent = text
  }
}

function stepTopic(st) {
  const g = st.goal
  if (g.type === 'deliver') return 'I have it.'
  return 'About this.'
}
