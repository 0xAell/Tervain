// Tervain 0.2 changes: Bellwether Vale story, title credits, and touch instructions.
// DOM HUD + menu panels. Reads sim; emits user intents via callbacks.
import { gameFile } from '../../../src/isometric/files'
import type { Sim, SimEvent } from '../sim/sim'
import { objectiveTarget } from '../sim/sim'
import { chartPoint } from '../../../src/isometric/valeMap'
import { PLAYER, CLASSES } from '../sim/content'
import { ITEMS, inventoryEffect, type ItemId } from '../sim/items'

export type PanelChoice =
  | { t: 'newgame'; classId: 'reaver' | 'vessel' }
  | { t: 'continue' }
  | { t: 'respawn' }
  | { t: 'title' | 'journal' | 'satchel' | 'map' }
  | { t: 'resume' }
  | { t: 'restartAtShrine' }
  | { t: 'equip'; itemId: ItemId }

const $ = (id: string): HTMLElement => document.getElementById(id)!

export class Hud {
  private dmgPool: HTMLElement[] = []
  private bannerT = 0
  onChoice: (c: PanelChoice) => void = () => {}
  private panelEl: HTMLElement | null = null
  fpsVisible = false

  constructor(private worldToScreen: (x: number, y: number, z: number) => { x: number; y: number }) {
    for (let i = 0; i < PLAYER.flaskMax; i++) {
      const d = document.createElement('div')
      d.className = 'flask'
      $('flasks').appendChild(d)
    }
  }

  // ---------- per-frame ----------
  sync(sim: Sim, fps: number): void {
    $('hpfill').style.width = `${Math.max(0, (sim.hp / sim.maxHp) * 100)}%`
    const flasks = $('flasks').children
    for (let i = 0; i < flasks.length; i++) flasks[i]!.classList.toggle('full', i < sim.flasks)
    $('souls').textContent = `◆ ${sim.souls}`
    $('level').textContent = `Lv ${sim.level}`
    const target = objectiveTarget(sim)
    $('route-name').textContent = target.label
    const dx = target.x - sim.px, dz = target.z - sim.pz
    const bearing = Math.atan2(dx, -dz)
    const directions = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW']
    $('route-distance').textContent = Math.hypot(dx, dz) < 6 ? 'Here' : Math.round(Math.hypot(dx, dz)) + ' m · ' + directions[(Math.round(bearing / (Math.PI / 4)) + 8) % 8]
    $('playerclass').textContent = sim.cls.name.toUpperCase()
    const relicId = sim.inventory.equipped.relic
    $('relic').textContent = relicId ? `RELIC · ${ITEMS[relicId].name.toUpperCase()}` : 'NO RELIC'
    $('skillname').textContent = sim.cls.skill.toUpperCase()
    const cdFrac = Math.max(0, sim.skillCd) / sim.cls.skillCd
    ;($('skillcd')).style.transform = `scaleY(${cdFrac})`
    const parryCdFrac = Math.max(0, sim.parryCd) / PLAYER.parryCd
    ;($('parrycd')).style.transform = `scaleY(${parryCdFrac})`
    $('fps').textContent = this.fpsVisible ? `${fps.toFixed(0)} fps` : ''
    this.syncTouchButtons(sim, cdFrac, parryCdFrac)

    const boss = sim.enemies.find(e => e.kind === 'barrow')
    const bossbar = $('bossbar')
    if (boss && boss.state !== 'dead' && sim.bossState === 'active') {
      bossbar.classList.remove('hidden')
      $('bosshpfill').style.width = `${(boss.hp / boss.maxHp) * 100}%`
    } else bossbar.classList.add('hidden')

    if (this.bannerT > 0) {
      this.bannerT -= 1 / 60
      if (this.bannerT <= 0) $('zonebanner').style.opacity = '0'
    }
  }

  // Touch action buttons live in static index.html markup (hidden via CSS on desktop) — keep
  // their cooldown/availability feedback driven from the same per-frame sim read as the
  // desktop skill box, rather than duplicating per-tick bookkeeping in the input layer.
  private syncTouchButtons(sim: Sim, skillCdFrac: number, parryCdFrac: number): void {
    const skillCd = document.getElementById('tbtn-skill-cd')
    if (skillCd) skillCd.style.transform = `scaleY(${skillCdFrac})`
    const parryCd = document.getElementById('tbtn-parry-cd')
    if (parryCd) parryCd.style.transform = `scaleY(${parryCdFrac})`
    const dodgeCd = document.getElementById('tbtn-dodge-cd')
    if (dodgeCd) dodgeCd.style.transform = `scaleY(${Math.max(0, Math.min(1, sim.dodgeCd / PLAYER.dodgeCd))})`
    const flaskBtn = document.getElementById('tbtn-flask')
    flaskBtn?.classList.toggle('depleted', sim.flasks <= 0 || sim.hp >= sim.maxHp)
  }

  onEvents(events: SimEvent[], sim: Sim): void {
    const hasItemGain = events.some((event) => event.t === 'itemGain')
    for (const ev of events) {
      if (ev.t === 'hit' && ev.x !== undefined) this.damageNumber(ev.x, 1.6, ev.z!, `${ev.n}`, false)
      if (ev.t === 'playerHit') {
        this.damageNumber(sim.px, 1.9, sim.pz, `-${ev.n}`, true)
        this.flash()
      }
      if (ev.t === 'levelup') this.banner(`LEVEL ${ev.n}`)
      if (ev.t === 'pocketCleared') this.banner('THE ROAD IS CLEAR')
      if (ev.t === 'itemGain' && ev.s && ev.s in ITEMS) this.banner(`RELIC FOUND · ${ITEMS[ev.s as ItemId].name.toUpperCase()}`)
      // The second pocket emits itemGain and gateOpen together. Keep the new relic
      // visible instead of replacing it in the same simulation tick.
      if (ev.t === 'gateOpen' && !hasItemGain) this.banner('RILLFORD FORD LIES AHEAD')
      if (ev.t === 'bossSpawn') this.banner('THE BARROW KNIGHT')
      if (ev.t === 'shrine') this.banner('RESTED · JOURNEY SAVED')
      if (ev.t === 'parry') this.banner('PERFECT PARRY')
    }
  }

  banner(text: string): void {
    const b = $('zonebanner')
    b.textContent = text
    b.style.opacity = '1'
    this.bannerT = 2.2
  }

  private messageTimer = 0
  notice(text: string): void {
    const el = $('field-notice')
    el.textContent = text
    window.clearTimeout(this.messageTimer)
    this.messageTimer = window.setTimeout(() => { el.textContent = '' }, 4200)
  }
  caption(text: string): void { $('field-caption').textContent = text }
  setInteraction(text: string | null): void {
    const node = $('field-prompt')
    node.hidden = !text
    if (text) $('field-action').textContent = text
  }
  loading(): void {
    const el = this.openPanel('<h2>Entering Bellwether Vale…</h2>')
    el.setAttribute('aria-live', 'polite')
  }
  showMap(sim: Sim, draw: (canvas: HTMLCanvasElement) => void): void {
    const el = this.openPanel('<section class="field-sheet"><h2 id="map-title">Bellwether Vale</h2><canvas id="vale-chart" width="580" height="340" aria-label="Map of the Vale, your position and your objective"></canvas><p class="route-legend"><span></span><strong></strong></p><div class="btnrow"><button id="btn-journal">Journal</button><button id="btn-satchel">Field pack</button><button id="btn-resume">Return</button></div></section>')
    const canvas = el.querySelector<HTMLCanvasElement>('#vale-chart')!
    draw(canvas)
    const dest = objectiveTarget(sim)
    const mark = chartPoint(dest, canvas.width, canvas.height)
    const ctx = canvas.getContext('2d')!
    ctx.strokeStyle = '#3e2520'; ctx.lineWidth = 3
    ctx.fillStyle = '#fdd273'
    ctx.beginPath(); ctx.moveTo(mark.x, mark.y - 6); ctx.lineTo(mark.x + 5, mark.y)
    ctx.lineTo(mark.x, mark.y + 6); ctx.lineTo(mark.x - 5, mark.y); ctx.closePath(); ctx.stroke(); ctx.fill()
    el.querySelector('strong')!.textContent = dest.label
    el.querySelector('#btn-resume')!.addEventListener('click', () => this.onChoice({ t: 'resume' }))
    el.querySelector('#btn-journal')!.addEventListener('click', () => this.onChoice({ t: 'journal' }))
    el.querySelector('#btn-satchel')!.addEventListener('click', () => this.onChoice({ t: 'satchel' }))
    this.prepareDialog(el, 'map-title', '#btn-resume')
  }
  showWorld(panel: { title: string; body: string; choices: readonly { label: string; disabled?: boolean }[] }, choose: (index: number) => void): void {
    const el = this.openPanel('<section class="field-sheet"><h2 id="world-title"></h2><p class="field-text"></p><div class="field-choices"></div><button id="btn-resume">Return</button></section>')
    el.querySelector('h2')!.textContent = panel.title
    el.querySelector('.field-text')!.textContent = panel.body
    const choices = el.querySelector('.field-choices')!
    panel.choices.forEach((c, i) => {
      const button = document.createElement('button')
      button.textContent = c.label; button.disabled = !!c.disabled
      button.addEventListener('click', () => choose(i)); choices.appendChild(button)
    })
    el.querySelector('#btn-resume')!.addEventListener('click', () => this.onChoice({ t: 'resume' }))
    this.prepareDialog(el, 'world-title', 'button:not(:disabled)')
  }
  private flash(): void {
    const f = $('hitflash')
    f.style.transition = 'none'
    f.style.opacity = '1'
    requestAnimationFrame(() => {
      f.style.transition = 'opacity 0.5s'
      f.style.opacity = '0'
    })
  }

  private damageNumber(x: number, y: number, z: number, text: string, hurt: boolean): void {
    if (this.dmgPool.length > 24) return
    const p = this.worldToScreen(x, y, z)
    const el = document.createElement('div')
    el.className = 'dmgnum' + (hurt ? ' hurt' : '')
    el.textContent = text
    el.style.left = `${p.x}px`
    el.style.top = `${p.y}px`
    $('hud').appendChild(el)
    this.dmgPool.push(el)
    requestAnimationFrame(() => {
      el.style.transform = `translateY(-46px)`
      el.style.opacity = '0'
    })
    setTimeout(() => { el.remove(); this.dmgPool = this.dmgPool.filter(e => e !== el) }, 750)
  }

  setBotBadge(on: boolean): void { $('botbadge').classList.toggle('hidden', !on) }
  setHudVisible(on: boolean): void { $('hud').style.display = on ? '' : 'none' }

  // ---------- panels ----------
  closePanel(): void { this.panelEl?.remove(); this.panelEl = null }

  private openPanel(html: string): HTMLElement {
    this.closePanel()
    const el = document.createElement('div')
    el.className = 'panel'
    el.innerHTML = html
    document.body.appendChild(el)
    this.panelEl = el
    return el
  }

  private prepareDialog(el: HTMLElement, titleId: string, focusSelector: string): void {
    el.setAttribute('role', 'dialog')
    el.setAttribute('aria-modal', 'true')
    el.setAttribute('aria-labelledby', titleId)
    el.querySelector<HTMLElement>(focusSelector)?.focus()
  }

  showTitle(hasSave: boolean, version: string): void {
    const el = this.openPanel(`
      <div class="title-copy"><img class="title-seal" src="${gameFile('vale/icons/seal.png')}" alt=""><h1>Tervain</h1>
      <div class="sub">BELLWETHER VALE</div>
      <p class="ford-premise">Wreckage washes up on the Grey Strand. Beyond the pines, the grain carts stand idle. Follow the road to Rillford and find what holds the ford.</p>
      <div class="btnrow">
        ${hasSave ? '<button id="btn-continue">CONTINUE</button>' : ''}
        <button id="btn-new">NEW JOURNEY</button>
      </div>
      </div><div id="controlsnote">WASD MOVE &nbsp;·&nbsp; SHIFT RUN &nbsp;·&nbsp; MOUSE AIM &nbsp;·&nbsp; LMB STRIKE &nbsp;·&nbsp; Q SKILL &nbsp;·&nbsp; F PARRY &nbsp;·&nbsp; SPACE DODGE<br/>
      1 FLASK &nbsp;·&nbsp; E INTERACT &nbsp;·&nbsp; J MAP &nbsp;·&nbsp; TAB RELICS &nbsp;·&nbsp; ESC PAUSE &nbsp;·&nbsp; M MUTE &nbsp;·&nbsp; V FPS</div>
      <p id="touchnote">Drag left to walk, farther to run. Hold and drag ATK to aim.</p>
      <footer id="gamecredits"><span>${version} · Built on Hollowmere</span> · <a href="${gameFile('licenses/index.html')}">Credits</a></footer>
    `)
    el.classList.add('vale-title')
    el.querySelector('#btn-new')?.addEventListener('click', () => this.showClassSelect())
    el.querySelector('#btn-continue')?.addEventListener('click', () => this.onChoice({ t: 'continue' }))
  }

  showClassSelect(): void {
    const cards = CLASSES.map(c => `
      <button type="button" class="classcard" data-class="${c.id}">
        <img class="class-icon" src="${gameFile(c.melee ? 'vale/icons/rusted_sword.png' : 'vale/icons/votive_reed.png')}" alt=""><span class="classcard-title">${c.name.toUpperCase()}</span>
        <span class="classcard-blurb">${c.blurb}</span>
        <span class="hint">HP ${c.hp} · ${c.melee ? 'BLADE' : 'BOLT'} · ${c.skill.toUpperCase()}</span>
      </button>`).join('')
    const el = this.openPanel(`
      <h2 id="class-dialog-title">CHOOSE YOUR CALLING</h2>
      <div class="classrow">${cards}</div>
      <div class="btnrow"><button id="btn-back">BACK</button></div>
    `)
    el.querySelectorAll('.classcard').forEach(card => {
      card.addEventListener('click', () => {
        this.onChoice({ t: 'newgame', classId: (card as HTMLElement).dataset.class as 'reaver' | 'vessel' })
      })
    })
    el.querySelector('#btn-back')?.addEventListener('click', () => this.onChoice({ t: 'title' }))
    this.prepareDialog(el, 'class-dialog-title', '.classcard')
  }

  showDeath(souls: number): void {
    const el = this.openPanel(`
      <h2 id="death-dialog-title" style="color:#c2453a">THE FORD CLAIMS YOU</h2>
      <div class="sub">THE SHRINE STILL BURNS &nbsp;·&nbsp; ◆ ${souls} KEPT</div>
      <div class="btnrow">
        <button id="btn-respawn">RISE AGAIN</button>
        <button id="btn-title" class="warn">ABANDON</button>
      </div>
    `)
    el.querySelector('#btn-respawn')?.addEventListener('click', () => this.onChoice({ t: 'respawn' }))
    el.querySelector('#btn-title')?.addEventListener('click', () => this.onChoice({ t: 'title' }))
    this.prepareDialog(el, 'death-dialog-title', '#btn-respawn')
  }

  showVictory(sim: Sim, timeSec: number, deaths: number): void {
    const mm = Math.floor(timeSec / 60), ss = Math.floor(timeSec % 60).toString().padStart(2, '0')
    const el = this.openPanel(`
      <h2 id="victory-dialog-title" style="color:#6fe3d4">THE FORD IS OPEN</h2>
      <div class="stats">
        At first light, the grain carts will cross into Rillford.<br/>
        ◆ ${sim.souls} SOULS &nbsp;·&nbsp; LEVEL ${sim.level} &nbsp;·&nbsp; ${mm}:${ss} &nbsp;·&nbsp; ${deaths} ${deaths === 1 ? 'DEATH' : 'DEATHS'}
      </div>
      <div class="btnrow">
        <button id="btn-explore">EXPLORE THE VALE</button><button id="btn-title">RETURN TO TITLE</button>
      </div>
    `)
    el.querySelector('#btn-title')?.addEventListener('click', () => this.onChoice({ t: 'title' }))
    el.querySelector('#btn-explore')!.addEventListener('click', () => this.onChoice({ t: 'resume' }))
    this.prepareDialog(el, 'victory-dialog-title', '#btn-explore')
  }

  showPause(muted: boolean): void {
    const el = this.openPanel(`
      <h2 id="pause-dialog-title">PAUSED</h2>
      <div class="btnrow">
        <button id="btn-resume">RESUME</button>
        <button id="btn-map">VALE MAP</button><button id="btn-shrine">LAST CHECKPOINT</button>
        <button id="btn-mute">${muted ? 'UNMUTE' : 'MUTE'}</button>
        <button id="btn-title" class="warn">TITLE</button>
      </div>
    `)
    el.querySelector('#btn-resume')?.addEventListener('click', () => this.onChoice({ t: 'resume' }))
    el.querySelector('#btn-map')?.addEventListener('click', () => this.onChoice({ t: 'map' }))
    el.querySelector('#btn-shrine')?.addEventListener('click', () => this.onChoice({ t: 'restartAtShrine' }))
    el.querySelector('#btn-title')?.addEventListener('click', () => this.onChoice({ t: 'title' }))
    el.querySelector('#btn-mute')?.addEventListener('click', (e) => {
      window.dispatchEvent(new CustomEvent('hm-mute-toggle'))
      const btn = e.currentTarget as HTMLElement
      btn.textContent = btn.textContent === 'MUTE' ? 'UNMUTE' : 'MUTE'
    })
    this.prepareDialog(el, 'pause-dialog-title', '#btn-resume')
  }

  showInventory(sim: Sim): void {
    const equipped = sim.inventory.equipped.relic
    const effect = inventoryEffect(sim.inventory)
    const effectSummary = [
      effect.damage > 0 ? `+${effect.damage} DAMAGE` : '',
      effect.maxHp > 0 ? `+${effect.maxHp} MAX HP` : '',
    ].filter(Boolean).join(' · ') || 'NO ACTIVE BOON'
    const cards = sim.inventory.owned.map((itemId) => {
      const item = ITEMS[itemId]
      const active = equipped === itemId
      return `
        <article class="reliccard ${active ? 'equipped' : ''}">
          <div class="rarity">${item.rarity.toUpperCase()} RELIC</div>
          <h3>${item.name.toUpperCase()}</h3>
          <p>${item.lore}</p>
          <div class="reliceffect">${item.effectText}</div>
          <button data-equip="${item.id}" aria-pressed="${active}" ${active ? 'disabled' : ''}>
            ${active ? 'EQUIPPED' : 'EQUIP'}
          </button>
        </article>`
    }).join('')

    const el = this.openPanel(`
      <h2 id="relic-dialog-title">RELICS OF THE FORD</h2>
      <div class="sub">ONE RELIC MAY ANSWER YOUR CALL</div>
      <div class="inventorysummary">
        ACTIVE BOON &nbsp;·&nbsp; ${effectSummary}
      </div>
      <div class="relicgrid">
        ${cards || '<div class="emptyrelics">Your pack holds no relics yet.<br/>Follow the road east from the Grey Strand.</div>'}
      </div>
      <div class="btnrow inventoryclose"><button id="btn-pack">FIELD PACK</button><button id="btn-resume">RETURN TO THE FORD</button></div>
    `)
    el.querySelector('#btn-pack')?.addEventListener('click', () => this.onChoice({ t: 'satchel' }))
    el.querySelectorAll<HTMLElement>('[data-equip]').forEach((button) => {
      button.addEventListener('click', () => {
        const itemId = button.dataset.equip
        if (itemId && itemId in ITEMS) this.onChoice({ t: 'equip', itemId: itemId as ItemId })
      })
    })
    el.querySelector('#btn-resume')?.addEventListener('click', () => this.onChoice({ t: 'resume' }))
    this.prepareDialog(el, 'relic-dialog-title', '[data-equip]:not([disabled]), #btn-resume')
  }
}
