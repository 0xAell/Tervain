// The world chart: an engraved map of the six shores with live ships and barges, realm hover and town details.
import { currentGuide, guide, legText } from '../sim/itinerary.js'
import { nextDeparture, fmtTime, vesselPose } from '../sim/routes.js'

const TINT = {
  heartland: [120, 150, 70],
  fjord: [96, 120, 140],
  ember: [150, 80, 50],
  highland: [140, 130, 170],
  desert: [205, 160, 80],
  fen: [100, 120, 70],
  isle: [150, 150, 130],
}
const KIND = {
  city: 'City',
  town: 'Town',
  village: 'Village',
  hamlet: 'Hamlet',
  outpost: 'Outpost',
  monastery: 'Monastery',
}
const FEATURE = {
  market: 'Market',
  smithy: 'Smithy',
  alchemy: 'Alchemist',
  shipwright: 'Shipwright',
  tavern: 'Tavern',
  temple: 'Temple',
  forge: 'Great forge',
  monastery: 'Monastery',
}

export function standingWord(n) {
  return n <= -40 ? 'Hostile' : n <= -10 ? 'Wary' : n < 15 ? 'Neutral' : n < 40 ? 'Friendly' : 'Honoured'
}

export class Chart {
  constructor(root, world, game, hooks) {
    this.root = root
    this.world = world
    this.game = game
    this.hooks = hooks
    this.canvas = root.querySelector('canvas')
    this.ctx = this.canvas.getContext('2d')
    this.tip = root.querySelector('.chart-tip')
    this.panel = root.querySelector('.chart-panel')
    const [x0, z0, x1, z1] = world.data.bounds
    this.b = { x0, z0, x1, z1, W: x1 - x0, D: z1 - z0 }
    this.view = { cx: 0, cz: 0, scale: 1 }
    this.selected = null
    this.hover = null
    this.base = null
    this.drag = null
    this.bind()
  }

  open(focusTown) {
    if (!this.base) this.base = this.paintBase()
    this.resize()
    const p = this.game.p
    if (focusTown) this.select(focusTown)
    this.view.cx = p.x
    this.view.cz = p.z
    this.view.scale = this.fit * 1.0
    this.clampView()
    this.draw()
  }

  resize() {
    const r = this.canvas.getBoundingClientRect()
    const dpr = Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(r.width * dpr)
    this.canvas.height = Math.round(r.height * dpr)
    this.dpr = dpr
    this.fit = Math.min(this.canvas.width / this.b.W, this.canvas.height / this.b.D) * 0.98
  }

  clampView() {
    const s = Math.max(this.fit, Math.min(this.fit * 12, this.view.scale))
    this.view.scale = s
    const hw = this.canvas.width / s / 2
    const hd = this.canvas.height / s / 2
    const { x0, x1, z0, z1 } = this.b
    this.view.cx = hw * 2 >= this.b.W ? (x0 + x1) / 2 : Math.max(x0 + hw, Math.min(x1 - hw, this.view.cx))
    this.view.cz = hd * 2 >= this.b.D ? (z0 + z1) / 2 : Math.max(z0 + hd, Math.min(z1 - hd, this.view.cz))
  }

  toScreen(x, z) {
    return [
      (x - this.view.cx) * this.view.scale + this.canvas.width / 2,
      (z - this.view.cz) * this.view.scale + this.canvas.height / 2,
    ]
  }

  toWorld(px, py) {
    return [
      (px - this.canvas.width / 2) / this.view.scale + this.view.cx,
      (py - this.canvas.height / 2) / this.view.scale + this.view.cz,
    ]
  }

  // The parchment, sea, relief and coasts, painted once at 2048 px.
  paintBase() {
    const G = this.world.heightGrid()
    const PW = 2048
    const PH = Math.round((PW * G.th) / G.tw)
    const c = document.createElement('canvas')
    c.width = PW
    c.height = PH
    const ctx = c.getContext('2d')
    const img = ctx.createImageData(PW, PH)
    const d = img.data
    const H = (i, j) => {
      i = Math.max(0, Math.min(G.tw - 1.001, i))
      j = Math.max(0, Math.min(G.th - 1.001, j))
      const i0 = Math.floor(i)
      const j0 = Math.floor(j)
      const fi = i - i0
      const fj = j - j0
      const k = j0 * G.tw + i0
      return (
        (G.h[k] * (1 - fi) + G.h[k + 1] * fi) * (1 - fj) +
        (G.h[k + G.tw] * (1 - fi) + G.h[k + G.tw + 1] * fi) * fj
      )
    }
    const sx = G.tw / PW
    const sy = G.th / PH
    const biomes = this.world.realms.map((R) => TINT[R.biome])
    let seed = 1
    const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647
    for (let y = 0; y < PH; y++)
      for (let x = 0; x < PW; x++) {
        const gi = x * sx
        const gj = y * sy
        const h = H(gi, gj)
        const o = (y * PW + x) * 4
        const grain = (rnd() - 0.5) * 10
        let r
        let g
        let b
        if (h < 0) {
          // Sea: pale near the coast, deeper further out, with engraved ripple contours.
          const depth = -h
          const t = Math.min(1, depth / 120)
          r = 196 - t * 40
          g = 204 - t * 30
          b = 196 - t * 14
          const ring = depth % 26
          if (depth < 90 && ring < 2.2) {
            r -= 34
            g -= 30
            b -= 24
          }
          if (y % 5 === 0 && depth > 60 && (x + y * 3) % 23 < 12) {
            r -= 10
            g -= 8
            b -= 6
          }
        } else {
          const k = Math.floor(gj) * G.tw + Math.floor(gi)
          const ri = G.realm[k]
          const tint = ri >= 0 ? biomes[ri] : [150, 150, 130]
          r = 232 * 0.8 + tint[0] * 0.2
          g = 220 * 0.8 + tint[1] * 0.2
          b = 190 * 0.8 + tint[2] * 0.2
          // Relief from the north-west.
          const dx = H(gi + 0.6, gj) - H(gi - 0.6, gj)
          const dz = H(gi, gj + 0.6) - H(gi, gj - 0.6)
          const shade = Math.max(-1, Math.min(1, (dx + dz) * 0.018))
          r -= shade * 38
          g -= shade * 38
          b -= shade * 34
          if (h > 300) {
            r -= 10
            g -= 10
            b -= 6
          }
          if (h < 3) {
            r += 6
            g += 4
          }
        }
        d[o] = r + grain
        d[o + 1] = g + grain
        d[o + 2] = b + grain * 0.8
        d[o + 3] = 255
      }
    // Coast: a dark ink line where the sign of the height changes.
    for (let y = 1; y < PH - 1; y++)
      for (let x = 1; x < PW - 1; x++) {
        const h = H(x * sx, y * sy)
        const hr = H((x + 1) * sx, y * sy)
        const hd = H(x * sx, (y + 1) * sy)
        if (h >= 0 !== hr >= 0 || h >= 0 !== hd >= 0) {
          for (const [ox, oy] of [
            [0, 0],
            [1, 0],
            [0, 1],
          ]) {
            const o = ((y + oy) * PW + x + ox) * 4
            d[o] = 70
            d[o + 1] = 52
            d[o + 2] = 36
          }
        }
      }
    ctx.putImageData(img, 0, 0)
    // Vignette.
    const grd = ctx.createRadialGradient(PW / 2, PH / 2, PH * 0.35, PW / 2, PH / 2, PW * 0.7)
    grd.addColorStop(0, 'rgba(0,0,0,0)')
    grd.addColorStop(1, 'rgba(70,45,20,0.28)')
    ctx.fillStyle = grd
    ctx.fillRect(0, 0, PW, PH)
    // Mountains as little hachures.
    ctx.strokeStyle = 'rgba(70,52,36,0.55)'
    ctx.lineWidth = 1
    for (let j = 0; j < G.th; j += 6)
      for (let i = 0; i < G.tw; i += 6) {
        const h = G.h[j * G.tw + i]
        if (h < 260) continue
        const px = (i / G.tw) * PW
        const py = (j / G.th) * PH
        const s = 4 + Math.min(8, (h - 260) / 50)
        ctx.beginPath()
        ctx.moveTo(px - s, py + s * 0.6)
        ctx.lineTo(px, py - s * 0.6)
        ctx.lineTo(px + s, py + s * 0.6)
        ctx.stroke()
      }
    return c
  }

  draw() {
    const ctx = this.ctx
    const cw = this.canvas.width
    const ch = this.canvas.height
    const W = this.world
    const s = this.view.scale
    const dpr = this.dpr
    ctx.fillStyle = '#c9cfc5'
    ctx.fillRect(0, 0, cw, ch)
    const [ax, ay] = this.toScreen(this.b.x0, this.b.z0)
    ctx.imageSmoothingEnabled = true
    ctx.drawImage(this.base, ax, ay, this.b.W * s, this.b.D * s)
    const line = (pts, style, width, dash = []) => {
      ctx.strokeStyle = style
      ctx.lineWidth = width * dpr
      ctx.setLineDash(dash.map((x) => x * dpr))
      ctx.beginPath()
      pts.forEach((p, i) => {
        const [x, y] = this.toScreen(p[0], p[p.length === 3 ? 2 : 1])
        if (i) ctx.lineTo(x, y)
        else ctx.moveTo(x, y)
      })
      ctx.stroke()
      ctx.setLineDash([])
    }
    // Realm hover wash.
    if (this.hover?.realm && !this.hover.town) {
      const R = this.hover.realm
      ctx.save()
      ctx.globalAlpha = 0.18
      ctx.fillStyle = `rgb(${TINT[R.biome].join(',')})`
      const [cx, cy] = this.toScreen(R.cx, R.cz)
      ctx.beginPath()
      ctx.ellipse(cx, cy, R.hx * 1.25 * s, R.hz * 1.25 * s, (-R.rotation * Math.PI) / 180, 0, Math.PI * 2)
      ctx.fill()
      ctx.restore()
    }
    for (const R of W.realms) {
      if (R.river?.pts) line(R.river.pts, 'rgba(60,100,130,0.85)', 2.2)
      for (const L of R.lakes) {
        const [x, y] = this.toScreen(L.x, L.z)
        ctx.fillStyle = 'rgba(150,180,190,0.9)'
        ctx.beginPath()
        ctx.arc(x, y, Math.max(2, L.r * s), 0, Math.PI * 2)
        ctx.fill()
      }
      for (const road of R.roads) line(road.pts, 'rgba(92,64,40,0.75)', 1.3, [5, 3])
    }
    // Lanes.
    for (const r of W.routes) {
      const locked = r.requires && !this.game.s.flags[r.requires]
      for (const leg of r.legs.slice(0, 1)) {
        if (r.kind === 'sea')
          line(leg.tab.pts, locked ? 'rgba(60,90,110,0.25)' : 'rgba(40,90,120,0.7)', 1.6, [7, 5])
        else line(leg.tab.pts, 'rgba(150,100,30,0.8)', 1.6, [2, 4])
      }
    }
    // Trace the actual town roads and lanes to the selected port, or to
    // the active pin and quest while no port is being inspected.
    const trip = this.selected ? guide(this.game, this.selected) : currentGuide(this.game)
    for (const leg of trip.legs) {
      const points = leg.road?.pts || leg.route.legs[leg.from === leg.route.from ? 0 : 1].tab.pts
      line(points, '#fbebba', 4.2)
      line(points, '#086b69', 2.35, leg.road ? [] : [6, 3])
    }
    // Realm names.
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    for (const R of W.realms) {
      const [x, y] = this.toScreen(R.cx, R.cz - R.hz * 1.08 - 260)
      const zoom = Math.min(1.5, this.view.scale / this.fit)
      const big = (R.id === 'moot' ? 11 : 15) * (0.8 + zoom * 0.35)
      ctx.font = `600 ${big * dpr}px 'Fraunces Variable', Georgia, serif`
      ctx.fillStyle = 'rgba(60,40,24,0.78)'
      const label = (/^[IVX]+$/.test(R.numeral || '') ? R.numeral + ' · ' : '') + R.name.toUpperCase()
      ctx.save()
      ctx.letterSpacing = 2.5 * dpr + 'px'
      ctx.fillText(label, x, y)
      ctx.restore()
      ctx.font = `italic ${11 * dpr}px 'Fraunces Variable', Georgia, serif`
      ctx.fillStyle = 'rgba(70,50,30,0.7)'
      if (R.epithet) ctx.fillText(R.epithet, x, y + big * dpr * 0.9)
    }
    // Places of note.
    for (const p of Object.values(W.places)) {
      const [x, y] = this.toScreen(p.x, p.z)
      ctx.fillStyle = 'rgba(70,50,30,0.85)'
      ctx.beginPath()
      ctx.moveTo(x, y - 5 * dpr)
      ctx.lineTo(x + 4 * dpr, y + 3 * dpr)
      ctx.lineTo(x - 4 * dpr, y + 3 * dpr)
      ctx.fill()
      if (s > this.fit * 2.2) {
        ctx.font = `italic ${10 * dpr}px 'Fraunces Variable', Georgia, serif`
        ctx.fillText(p.name, x, y + 12 * dpr)
      }
    }
    if (s > this.fit * 3) {
      ctx.save()
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.font = 'bold ' + 12 * dpr + 'px Georgia,serif'
      for (const l of W.lamps) {
        const [x,y] = this.toScreen(l.x,l.z)
        if (x < 0 || y < 0 || x > ctx.canvas.width || y > ctx.canvas.height) continue
        const burning = this.game.s.flags[l.id]
        ctx.fillStyle = burning ? '#38706a' : '#8e4e1d'
        ctx.fillText(burning ? '✹' : '✧', x, y)
      }
      for (const site of W.sites) {
        if (site.kind === 'post' || this.game.s.post.landmarks[site.id]) continue
        const [x, y] = this.toScreen(site.x, site.z)
        if (x < 0 || y < 0 || x > ctx.canvas.width || y > ctx.canvas.height) continue
        ctx.fillStyle = site.kind === 'song' ? '#8c3420' : '#195b5a'
        ctx.fillText({ camp: '▲', cairn: '♦', well: '○', cache: '▪', song: '♪' }[site.kind], x, y)
      }
      ctx.restore()
    }
    // Settlements.
    for (const t of W.towns) {
      const [x, y] = this.toScreen(t.x, t.z)
      const hot = this.hover?.town === t || this.selected === t
      this.townIcon(ctx, t, x, y, hot)
      const major = t.kind === 'city' || t.kind === 'town' || t.realm === 'moot'
      if (major || s > this.fit * 1.9 || hot) {
        ctx.font = `${major ? 600 : 500} ${(major ? 13 : 11) * dpr}px 'Fraunces Variable', Georgia, serif`
        ctx.lineWidth = 3 * dpr
        ctx.strokeStyle = 'rgba(240,230,205,0.85)'
        ctx.strokeText(t.name, x, y + 15 * dpr)
        ctx.fillStyle = hot ? '#7a2a14' : 'rgba(40,26,14,0.95)'
        ctx.fillText(t.name, x, y + 15 * dpr)
      }
    }
    // Ships and barges, live.
    const t = this.game.s.t
    for (const r of W.routes)
      for (const ship of r.ships) {
        const p = vesselPose(r, t, {}, ship.k)
        const [x, y] = this.toScreen(p.x, p.z)
        ctx.save()
        ctx.translate(x, y)
        ctx.rotate(-p.yaw + Math.PI)
        ctx.fillStyle = r.kind === 'sea' ? '#2a4a62' : '#8a5a1a'
        ctx.beginPath()
        if (r.kind === 'sea') {
          ctx.moveTo(0, -7 * dpr)
          ctx.lineTo(3.5 * dpr, 4 * dpr)
          ctx.lineTo(-3.5 * dpr, 4 * dpr)
        } else ctx.ellipse(0, 0, 3.4 * dpr, 6.5 * dpr, 0, 0, Math.PI * 2)
        ctx.fill()
        ctx.restore()
      }
    // Tracked target and the runner.
    const tracked = this.game.tracked()
    const target = tracked && this.game.target(tracked.id)
    if (target) {
      const [x, y] = this.toScreen(target.x, target.z)
      ctx.strokeStyle = '#b0301a'
      ctx.lineWidth = 2 * dpr
      ctx.beginPath()
      ctx.arc(x, y, 9 * dpr, 0, Math.PI * 2)
      ctx.stroke()
      ctx.beginPath()
      ctx.arc(x, y, 3 * dpr, 0, Math.PI * 2)
      ctx.fillStyle = '#b0301a'
      ctx.fill()
    }
    if (this.game.s.waypoint) {
      const [x, y] = this.toScreen(this.game.s.waypoint.x, this.game.s.waypoint.z)
      ctx.fillStyle = '#2a6a5a'
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.lineTo(x - 6 * dpr, y - 14 * dpr)
      ctx.lineTo(x + 6 * dpr, y - 14 * dpr)
      ctx.fill()
    }
    const P = this.game.p
    const [px, py] = this.toScreen(P.x, P.z)
    ctx.save()
    ctx.translate(px, py)
    ctx.rotate(-P.yaw + Math.PI)
    ctx.fillStyle = '#c0281a'
    ctx.strokeStyle = '#fff4dc'
    ctx.lineWidth = 2 * dpr
    ctx.beginPath()
    ctx.moveTo(0, -10 * dpr)
    ctx.lineTo(7 * dpr, 8 * dpr)
    ctx.lineTo(0, 4 * dpr)
    ctx.lineTo(-7 * dpr, 8 * dpr)
    ctx.closePath()
    ctx.stroke()
    ctx.fill()
    ctx.restore()
    this.compass(ctx, cw - 70 * dpr, ch - 80 * dpr, 44 * dpr)
    this.scaleBar(ctx, 24 * dpr, ch - 28 * dpr)
  }

  townIcon(ctx, t, x, y, hot) {
    const dpr = this.dpr
    ctx.fillStyle = hot ? '#7a2a14' : '#3a2616'
    ctx.strokeStyle = hot ? '#7a2a14' : '#3a2616'
    ctx.lineWidth = 1.6 * dpr
    const r = { city: 7, town: 5.5, village: 4, hamlet: 3, outpost: 4, monastery: 5 }[t.kind] * dpr
    if (t.kind === 'city') {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fillStyle = 'rgba(240,228,200,0.95)'
      ctx.fill()
      ctx.stroke()
      for (let i = 0; i < 8; i++) {
        const a = (i / 8) * Math.PI * 2
        ctx.fillStyle = hot ? '#7a2a14' : '#3a2616'
        ctx.fillRect(x + Math.cos(a) * r - 1.5 * dpr, y + Math.sin(a) * r - 1.5 * dpr, 3 * dpr, 3 * dpr)
      }
      ctx.beginPath()
      ctx.arc(x, y, r * 0.38, 0, Math.PI * 2)
      ctx.fill()
    } else if (t.kind === 'town') {
      ctx.fillRect(x - r, y - r * 0.7, r * 2, r * 1.4)
      ctx.fillStyle = 'rgba(240,228,200,0.9)'
      ctx.fillRect(x - r * 0.5, y - r * 0.2, r, r * 0.9)
    } else if (t.kind === 'monastery') {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.stroke()
      ctx.fillRect(x - 0.8 * dpr, y - r * 0.8, 1.6 * dpr, r * 1.6)
      ctx.fillRect(x - r * 0.6, y - r * 0.3, r * 1.2, 1.6 * dpr)
    } else if (t.kind === 'outpost') {
      ctx.fillRect(x - r * 0.45, y - r, r * 0.9, r * 2)
      ctx.fillRect(x - r * 0.7, y - r * 1.1, r * 1.4, r * 0.4)
    } else {
      ctx.beginPath()
      ctx.arc(x, y, r, 0, Math.PI * 2)
      ctx.fill()
    }
    if (t.mast) {
      ctx.strokeStyle = '#8a5a1a'
      ctx.beginPath()
      ctx.moveTo(x + r + 2 * dpr, y + r)
      ctx.lineTo(x + r + 2 * dpr, y - r - 6 * dpr)
      ctx.stroke()
    }
  }

  compass(ctx, x, y, r) {
    ctx.save()
    ctx.translate(x, y)
    ctx.strokeStyle = 'rgba(60,40,24,0.8)'
    ctx.fillStyle = 'rgba(60,40,24,0.85)'
    ctx.lineWidth = this.dpr
    ctx.beginPath()
    ctx.arc(0, 0, r * 0.62, 0, Math.PI * 2)
    ctx.stroke()
    for (let i = 0; i < 4; i++) {
      ctx.rotate(Math.PI / 2)
      ctx.beginPath()
      ctx.moveTo(0, -r)
      ctx.lineTo(r * 0.14, 0)
      ctx.lineTo(-r * 0.14, 0)
      ctx.fill()
    }
    ctx.font = `600 ${11 * this.dpr}px 'Fraunces Variable', Georgia, serif`
    ctx.textAlign = 'center'
    ctx.fillText('N', 0, -r - 8 * this.dpr)
    ctx.restore()
  }

  scaleBar(ctx, x, y) {
    const km = [1, 2, 5, 10].find((k) => k * 1000 * this.view.scale > 80 * this.dpr) || 10
    const w = km * 1000 * this.view.scale
    ctx.fillStyle = 'rgba(60,40,24,0.85)'
    ctx.fillRect(x, y, w, 3 * this.dpr)
    ctx.fillRect(x, y - 4 * this.dpr, 1.5 * this.dpr, 10 * this.dpr)
    ctx.fillRect(x + w, y - 4 * this.dpr, 1.5 * this.dpr, 10 * this.dpr)
    ctx.font = `${11 * this.dpr}px 'Nunito Sans Variable', sans-serif`
    ctx.textAlign = 'left'
    ctx.fillText(`${km} km`, x + w + 6 * this.dpr, y + 2 * this.dpr)
  }

  pick(px, py) {
    const [x, z] = this.toWorld(px, py)
    let town = null
    let best = 16 * this.dpr
    for (const t of this.world.towns) {
      const [sx, sy] = this.toScreen(t.x, t.z)
      const d = Math.hypot(sx - px, sy - py)
      if (d < best) {
        best = d
        town = t
      }
    }
    const realm = this.world.terrain.realmAt(x, z)
    return { x, z, town, realm }
  }

  chapterOf(realmId) {
    return this.world.chronicle.quests.find(
      (q) => q.kind === 'main' && q.realm === realmId && q.chapter !== 'Prologue',
    )
  }

  showTip(h, mx, my) {
    const tip = this.tip
    if (!h.realm && !h.town) {
      tip.hidden = false
      tip.innerHTML = `<b>The Sundered Sea</b><span>Open water between the six shores. Packets keep to the lanes.</span>`
    } else if (h.town) {
      const t = h.town
      const R = this.world.realmById[t.realm]
      tip.hidden = false
      tip.innerHTML = `<b>${t.name}</b><span>${KIND[t.kind]}${t.population ? ' · ' + t.population.toLocaleString('en') + ' souls' : ''} · ${R.name}</span><em>Click for details</em>`
    } else {
      const R = h.realm
      const ch = this.chapterOf(R.id)
      const of = R.id === 'moot' ? 'Neutral ground' : `Realm ${R.numeral} of VI`
      const seen = this.game.s.visited[R.id] ? '' : ' · not yet visited'
      tip.hidden = false
      tip.innerHTML = `<small>${of}${seen}</small><b>${R.name}</b><i>${R.epithet || ''}</i><span>${R.summary || ''}</span>${ch ? `<em>Chronicle ${ch.chapter === 'Finale' ? 'finale' : 'chapter ' + ch.chapter}: ${ch.title}</em>` : ''}`
    }
    const r = this.root.getBoundingClientRect()
    tip.style.left = Math.min(r.width - 320, mx - r.left + 18) + 'px'
    tip.style.top = Math.min(r.height - 160, my - r.top + 18) + 'px'
  }

  select(t) {
    this.selected = t
    this.renderPanel()
  }

  renderPanel() {
    const t = this.selected
    const P = this.panel
    if (!t) {
      P.hidden = true
      return
    }
    const W = this.world
    const g = this.game
    const R = W.realmById[t.realm]
    const fac = W.factions[t.faction]
    const st = fac ? g.s.standing[fac.id] || 0 : 0
    const people = W.npcs.filter((n) => n.town === t.id)
    const routes = W.routes.filter((r) => r.from === t.id || r.to === t.id)
    const ch = this.chapterOf(R.id)
    const features = [...(t.features || [])]
    if (t.dock || routes.some((r) => r.kind === 'sea')) features.push('harbour')
    if (t.mast) features.push('mast')
    const chip = (f) =>
      `<span class="chip">${FEATURE[f] || (f === 'harbour' ? 'Harbour' : f === 'mast' ? 'Sky-mast' : f)}</span>`
    P.hidden = false
    P.innerHTML = `
      <button class="close" data-act="chart-close-panel" aria-label="Close">×</button>
      <small>${R.id === 'moot' ? 'Neutral ground' : 'Realm ' + R.numeral + ' of VI · ' + R.name}</small>
      <h2>${t.name}</h2>
      <div class="sub">${KIND[t.kind]}${t.population ? ' · ' + t.population.toLocaleString('en') + ' souls' : ''}${g.s.visited['town:' + t.id] ? ' · visited' : ''}</div>
      <p>${t.description || ''}</p>
      ${t.known_for ? `<p class="known"><b>Known for</b> ${t.known_for}</p>` : ''}
      <dl>
        <dt>Held by</dt><dd>${t.ruler || '—'}</dd>
        ${fac ? `<dt>Faction</dt><dd>${fac.name} · <span class="standing s${Math.sign(st)}">${standingWord(st)} (${st > 0 ? '+' : ''}${st})</span></dd>` : ''}
        ${ch ? `<dt>Chronicle</dt><dd>${ch.chapter === 'Finale' ? 'Finale' : 'Chapter ' + ch.chapter}: ${ch.title}</dd>` : ''}
      </dl>
      <p class="travel-plan">${this.travelPlan(t)}</p>
      <div class="chips">${features.map(chip).join('')}</div>
      ${people.length ? `<h3>People of note</h3><ul class="people">${people.map((n) => `<li><b>${n.name}</b> <span>${n.title || ''}${n.trainer ? ' · trainer' : ''}${n.trader ? ' · trader' : ''}</span></li>`).join('')}</ul>` : ''}
      ${routes.length ? `<h3>Departures</h3><ul class="departures" data-town="${t.id}"></ul>` : ''}
      <div class="row">
        <button data-act="chart-track">Mark on compass</button>
        <button data-act="chart-post">Mark post</button>
        ${g.post.cart(t.id).ok ? `<button data-act="chart-cart">${g.post.cart(t.id).description}</button>` : ''}
      </div>`
    this.renderDepartures()
  }

  travelPlan(t) {
    const trip = guide(this.game, t)
    if (trip.locked) return trip.heading
    if (!trip.legs.length) return 'Local destination'
    return trip.legs.map((l) => legText(this.world, l)).join(' → ')
  }

  renderDepartures() {
    const ul = this.panel.querySelector('.departures')
    if (!ul || !this.selected) return
    const t = this.selected
    const W = this.world
    const rows = []
    for (const r of W.routes.filter((r) => r.from === t.id || r.to === t.id)) {
      const other = W.townById[r.from === t.id ? r.to : r.from]
      const nd = nextDeparture(r, t.id, this.game.s.t)
      const ship = r.ships[nd.ship]
      const locked = r.requires && !this.game.s.flags[r.requires]
      rows.push(
        `<li><b>${r.kind === 'sea' ? '⚓' : '◇'} ${r.name}</b> to ${other.name}<span>${locked ? 'Show Iselde Varr all six seals at Wellcross Keep' : `${ship.name} ${nd.docked ? 'at the ' + (r.kind === 'sea' ? 'quay' : 'mast') + ', leaves in' : 'due, leaves in'} ${fmtTime(nd.in)}`}</span></li>`,
      )
    }
    ul.innerHTML = rows.join('')
  }

  bind() {
    const c = this.canvas
    c.addEventListener('mousemove', (e) => {
      const dpr = this.dpr || 1
      const r = c.getBoundingClientRect()
      const px = (e.clientX - r.left) * dpr
      const py = (e.clientY - r.top) * dpr
      if (this.drag) {
        this.view.cx -= (px - this.drag.x) / this.view.scale
        this.view.cz -= (py - this.drag.y) / this.view.scale
        this.drag.x = px
        this.drag.y = py
        this.drag.moved = true
        this.clampView()
        this.draw()
        return
      }
      this.hover = this.pick(px, py)
      this.showTip(this.hover, e.clientX, e.clientY)
      c.style.cursor = this.hover.town ? 'pointer' : 'grab'
      this.draw()
    })
    c.addEventListener('mouseleave', () => {
      this.tip.hidden = true
      this.hover = null
      this.drag = null
    })
    c.addEventListener('mousedown', (e) => {
      const dpr = this.dpr || 1
      const r = c.getBoundingClientRect()
      this.drag = { x: (e.clientX - r.left) * dpr, y: (e.clientY - r.top) * dpr, moved: false }
    })
    addEventListener('mouseup', (e) => {
      if (!this.drag) return
      const moved = this.drag.moved
      this.drag = null
      if (moved || e.target !== c) return
      const dpr = this.dpr || 1
      const r = c.getBoundingClientRect()
      const h = this.pick((e.clientX - r.left) * dpr, (e.clientY - r.top) * dpr)
      if (h.town) this.select(h.town)
      this.draw()
    })
    c.addEventListener(
      'wheel',
      (e) => {
        e.preventDefault()
        const dpr = this.dpr || 1
        const r = c.getBoundingClientRect()
        const px = (e.clientX - r.left) * dpr
        const py = (e.clientY - r.top) * dpr
        const [wx, wz] = this.toWorld(px, py)
        this.view.scale *= Math.exp(-e.deltaY * 0.0015)
        this.clampView()
        const [nx, nz] = this.toWorld(px, py)
        this.view.cx += wx - nx
        this.view.cz += wz - nz
        this.clampView()
        this.draw()
      },
      { passive: false },
    )
    this.panel.addEventListener('click', (e) => {
      const act = e.target.closest('[data-act]')?.dataset.act
      if (!act || !this.selected) return
      if (act === 'chart-close-panel') this.select(null)
      if (act === 'chart-cart') this.hooks.cart(this.selected.id)
      if (act === 'chart-post') this.hooks.post(this.selected.id)
      if (act === 'chart-track') {
        this.game.s.post.focus = null
        this.game.s.waypoint = { x: this.selected.x, z: this.selected.z, name: this.selected.name }
        this.hooks.message?.(`${this.selected.name} marked on your compass.`)
        this.draw()
      }
    })
  }

  // Ships move while the chart is open.
  tick() {
    this.draw()
    this.renderDepartures()
  }
}
