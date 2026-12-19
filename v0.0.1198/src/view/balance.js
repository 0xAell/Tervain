import * as THREE from 'three'
import { G } from './kit.js'
import { Joiner, dyes } from './carpentry.js'
import { totalOf } from '../data/measures.js'
const bronze = 0xac6229,
  gold = 0xffc253,
  cream = 0xffe6b7,
  black = 0x293944
const number = [0x397f80, 0xb94e32, 0x4062a2, 0x69467f, 0x2f6355]
const arm = 1.02
export class Balance {
  constructor(parent, mats, order, good) {
    this.order = order
    this.pans = []
    this.pieces = []
    this.angle = 0
    this.velocity = 0
    const plinth = new Joiner()
    for (const [r, h, y, c] of [
      [0.32, 0.09, 0.993, black],
      [0.283, 0.061, 1.084, gold],
      [0.182, 0.111, 1.145, bronze],
      [0.077, 1.17, 1.21, black],
      [0.137, 0.061, 1.851, gold],
      [0.128, 0.27, 2.19, gold],
    ]) {
      plinth.peg(c, 0, y, -2.515, r, h, 1, 12)
    }
    for (const s of [-1, 1]) plinth.stick(bronze, [s * 0.295, 1.1, -2.52], [0, 1.87, -2.52], 0.045)
    plinth.k.add('solid', G.torus(0.225, 0.026, Math.PI * 2, 18), gold, [0, 2.509, -2.525])
    parent.add(plinth.k.build(mats))
    const lever = new Joiner()
    lever.box(bronze, 0, -0.056, 0, arm * 2, 0.077, 0.124)
    lever.box(gold, 0, 0.02, 0.018, arm * 2, 0.023, 0.14)
    lever.stick(gold, [0, 0, 0.12], [0, 0.337, 0.12], 0.032)
    lever.dot(black, 0, 0, 0.076, 0.12)
    lever.dot(gold, 0, 0, 0.16, 0.061)
    this.beam = lever.k.build(mats)
    this.beam.position.set(0, 2.371, -2.515)
    parent.add(this.beam)
    for (const s of [-1, 1]) {
      const pan = new Joiner()
      for (let j = 0; j < 3; j++) {
        const a = j * 2.094 + Math.PI / 2
        pan.stick(gold, [0, 0, 0], [Math.cos(a) * 0.369, -0.696, Math.sin(a) * 0.369], 0.012)
      }
      pan.peg(bronze, 0, -0.802, 0, 0.171, 0.108, 2.34, 16)
      pan.peg(gold, 0, -0.7, 0, 0.407, 0.037, 1, 16)
      pan.peg(black, 0, -0.664, 0, 0.36, 0.018, 1, 16)
      pan.dot(gold, 0, 0, 0, 0.061)
      if (s < 0) {
        pan.box(dyes[good], 0, -0.643, 0, 0.472, 0.296, 0.359)
        pan.box(cream, 0, -0.649, 0, 0.066, 0.305, 0.369)
        pan.box(gold, 0, -0.649, 0, 0.475, 0.316, 0.067)
        pan.dot(0xab2817, 0, -0.331, 0, 0.077, 0.45)
      }
      const cup = pan.k.build(mats)
      this.pans.push(cup)
      parent.add(cup)
    }
    order.weights.forEach((w, i) => {
      const a = i * 2.5133 + 0.412
      const piece = new Joiner(),
        r = 0.068 + 0.00238 * w,
        h = 0.107 + w * 0.009
      piece.peg(number[i], 0, 0, 0, r, h, 0.85, 8)
      piece.peg(gold, 0, 0.031, 0, r * 1.017, 0.027)
      piece.peg(gold, 0, h, 0, r * 0.82, 0.021)
      piece.peg(black, 0, h + 0.018, 0, 0.021, 0.039)
      piece.dot(gold, 0, h + 0.062, 0, 0.041, 0.85)
      const root = piece.k.build(mats)
      const shelf = new THREE.Vector3(-0.889 + 0.448 * i, 1, -1.91)
      root.position.copy(shelf)
      parent.add(root)
      this.pieces.push({ shelf, root, t: 0, x: 0.186 * Math.cos(a), z: 0.186 * Math.sin(a) })
    })
    this.update(0, 0)
  }

  update(dt, mask) {
    const mismatch = this.order.target - totalOf(this.order.weights, mask)
    const goal = 0.258 * Math.tanh(mismatch * 0.18)
    // Short substeps keep the damped beam stable even on slower machines.
    for (let left = dt; left > 0; left -= 0.009) {
      const h = Math.min(left, 0.009)
      this.velocity += (goal - this.angle) * 100 * h
      this.velocity *= Math.exp(-10 * h)
      this.angle += this.velocity * h
    }
    this.beam.rotation.z = this.angle
    this.pans.forEach((cup, i) => {
      const a = arm * (2 * i - 1)
      cup.position.set(Math.cos(this.angle) * a, 2.371 + Math.sin(this.angle) * a, -2.515)
    })
    const p = this.pans[1].position
    this.pieces.forEach((w, i) => {
      const on = mask & (1 << i)
      w.t = THREE.MathUtils.clamp(w.t + dt * (on ? 3.77 : -3.77), 0, 1)
      const f = w.t * w.t * (3 - 2 * w.t)
      w.root.position.set(
        THREE.MathUtils.lerp(w.shelf.x, p.x + w.x, f),
        THREE.MathUtils.lerp(w.shelf.y, p.y - 0.641, f) + 0.469 * Math.sin(f * Math.PI),
        THREE.MathUtils.lerp(w.shelf.z, p.z + w.z, f) + 0.13 * Math.sin(f * Math.PI),
      )
    })
  }
}
