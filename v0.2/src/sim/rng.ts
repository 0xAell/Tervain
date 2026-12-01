// Deterministic PRNG (mulberry32) + state hashing. All sim randomness MUST flow through Rng.
export class Rng {
  private s: number
  constructor(seed: number) { this.s = seed >>> 0 }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0
    let t = this.s
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
  range(min: number, max: number): number { return min + (max - min) * this.next() }
  state(): number { return this.s }
}

// FNV-1a over a number stream, quantized to avoid float noise.
export class Hasher {
  private h = 0x811c9dc5
  add(n: number): void {
    const q = Math.round(n * 1000) | 0
    for (let i = 0; i < 4; i++) {
      this.h ^= (q >>> (i * 8)) & 0xff
      this.h = Math.imul(this.h, 0x01000193)
    }
  }
  digest(): number { return this.h >>> 0 }
}
