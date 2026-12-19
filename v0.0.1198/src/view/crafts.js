// One tileable four-channel paint sheet shared by the built and natural worlds.
// R: weathered ashlar, G: saw marks, B: fired clay, A: gravel. Measured in metres.
import * as THREE from 'three'
import { hash } from '../sim/noise.js'

let sheet
export function paint() {
  if (sheet) return sheet
  const n = 512,
    data = new Uint8Array(n * n * 4),
    tau = 2 * Math.PI
  const sq = (x) => x * x,
    sat = (x) => Math.min(1, Math.max(0, x)),
    fract = (x) => x - Math.floor(x)
  for (let j = 0; j < n; j++)
    for (let i = 0; i < n; i++) {
      const x = i / n,
        y = j / n,
        p = (j * n + i) * 4
      const grit = hash(i, j, 1261) - 0.5
      const dint = hash(i >> 2, j >> 2, 724) - 0.5
      const stria = Math.sin(tau * (x * 2 + y)) * 0.5 + Math.cos(tau * (x - y * 3)) * 0.25
      const v = 8 * y + 0.04 * Math.sin(tau * (x * 4)) + 0.022 * dint + 0.011 * grit
      const row = Math.floor(v)
      const u =
        6 * x + 0.44 * (row & 1) + 0.16 * hash(0, row & 7, 32) + 0.024 * Math.cos(tau * (y * 4)) + 0.023 * dint
      const block = hash(Math.floor(u) % 6, row & 7, 47)
      const a = 2 * fract(u) - 1,
        b = 2 * fract(v) - 1
      const edge = 1 - Math.pow(sq(sq(a)) + sq(sq(b)), 0.25)
      const grout = sat(edge * 9.5)
      const relief = sat(0.68 + block * 0.25 + grit * 0.1 + dint * 0.06 + stria * 0.04)
      data[p] = 255 * sat(0.39 * (1 - grout) + (relief - (b + 0.5 * a) * grout * (1 - grout) * 0.57) * grout)
      const board = y * 12
      const knot = Math.cos(tau * x) * 0.17 + Math.cos(tau * (y * 4 - x * 3)) * 0.06
      const grain = Math.sin(tau * (board * 9 + knot + stria * 0.12))
      const slat = fract(board)
      data[p + 1] =
        255 *
        sat(
          0.68 +
            0.18 * hash(13, Math.floor(board), 73) +
            0.058 * grain +
            0.06 * stria +
            0.08 * grit -
            (slat < 0.045 ? 0.35 : slat < 0.11 ? -0.16 : 0),
        )
      const tile = fract(10 * x + 0.5 * (Math.floor(y * 12) & 1))
      const rim = fract(12 * y + 0.08 * sq(tile * 2 - 1))
      data[p + 2] =
        255 *
        sat(
          0.8 +
            0.06 * grit +
            0.07 * Math.sin(tile * tau) +
            0.04 * stria -
            0.25 * sat(1 - rim * 6) -
            0.29 * sat(1 - tile * 7) +
            0.13 * sat(rim * 8 - 7),
        )
      data[p + 3] =
        255 * sat(0.75 + 0.15 * grit + 0.11 * dint + 0.1 * stria + 0.1 * (hash(i >> 4, j >> 4, 9) - 0.45))
    }
  sheet = new THREE.DataTexture(data, n, n, THREE.RGBAFormat)
  sheet.magFilter = THREE.LinearFilter
  sheet.minFilter = THREE.LinearMipmapLinearFilter
  sheet.anisotropy = 4
  sheet.wrapS = sheet.wrapT = THREE.RepeatWrapping
  sheet.generateMipmaps = true
  sheet.needsUpdate = true
  return sheet
}

const layers = {
  masonry: [0, 0.21, 0.31],
  paving: [0, 0.32, 0.43],
  plank: [1, 0.125, 0.29],
  slate: [2, 0.23, 0.2],
  pane: [3, 1, 1],
  lime: [4, 0.32, 0.48],
}
export function project(g, kind) {
  const [layer, sx, sy] = layers[kind]
  const { position: p, normal: n } = g.attributes
  const data = new Float32Array(p.count * 3)
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i),
      y = p.getY(i),
      z = p.getZ(i)
    const top = kind === 'paving' || Math.abs(n.getY(i)) > 0.95,
      side = Math.abs(n.getX(i)) > Math.abs(n.getZ(i))
    const a = top ? x : side ? z : x
    const b = top ? z : y
    data[i * 3] = a * sx
    data[i * 3 + 1] = b * sy
    data[i * 3 + 2] = layer
  }
  g.setAttribute('aCraft', new THREE.BufferAttribute(data, 3))
}
export function isCraft(key) {
  return Object.hasOwn(layers, key)
}

export function craftMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.86 })
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uCraft = { value: paint() }
    sh.vertexShader =
      'attribute vec3 aCraft; varying vec3 surface;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nsurface=aCraft;')
    sh.fragmentShader =
      'uniform sampler2D uCraft; varying vec3 surface;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec4 chip=texture2D(uCraft,surface.xy);
      float amount=surface.z<.5?chip.r:surface.z<1.5?chip.g:surface.z<2.5?chip.b:surface.z<3.5?1.:mix(chip.a,chip.r,.28);
      diffuseColor.rgb*=amount*1.34;
      if (surface.z<.5) diffuseColor.rgb+=vec3(.018,.02,.017)*(1.-amount);
    `,
      )
  }
  return m
}

export function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({
    vertexColors: true,
    roughness: 0.46,
    emissive: 0xffba61,
    emissiveIntensity: 0,
  })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader =
      'attribute vec3 aCraft; varying vec2 casement;\n' +
      sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ncasement=aCraft.xy;')
    sh.fragmentShader =
      'varying vec2 casement;\n' +
      sh.fragmentShader.replace(
        '#include <color_fragment>',
        `
      #include <color_fragment>
      vec2 line=abs(fract(casement*vec2(2.22,2.5)+.5)-.5);
      float pane=smoothstep(.02,.06,min(line.x,line.y));
      float closeFade=1.-smoothstep(25.,90.,length(vViewPosition));
      pane=mix(.85,pane,closeFade);
      diffuseColor.rgb*=.4+pane*.85;
      totalEmissiveRadiance*=pane;
    `,
      )
  }
  m.defaultAttributeValues = { aCraft: [0.22, 0.23, 0] }
  return m
}
