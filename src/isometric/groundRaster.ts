import { terrainTile } from './relief';
import { risePixels, PROJECTION } from './projection';
import { canopyShade } from './riverHabitat';
import { roadWeight } from '../core/world/terrain';
import { toBuildingLocal } from '../core/world/interiors';
import type { FieldSpec } from '../core/world/layout';
import { bridgeShade } from './crossing';
import { wheelWear, yardAt, yardPixel } from './settlement';
import type { Atlas } from './atlas';
import { cropHeadland, cropRowSpacing, fieldAt, landMaterial, sandCover, woodlandCover } from './landCover';
import { coursesInFrame, stoneFlow, waterProfile, type WetPoint } from './water';
import { bedDepth, seaPhases } from './swell';
import { mix, rgba } from './waterPalette';

export const SIZE = 96,
  BLOCK = 8,
  BLOCKS = SIZE / BLOCK;
export const materials = [
  'grass',
  'sand',
  'shallows',
  'sea',
  'trail',
  'woodland',
  'rock',
  'floor',
  'field',
  'stone',
  'river',
  'pool',
];
export const SAND = 1,
  SHOAL = 2,
  SEA = 3,
  ROCK = 6,
  POOL = 11;
export type Texture = ReturnType<Atlas['read']>[number];
type Sample = {
  dry: number;
  wood: number;
  lane: number;
  rut: number;
  sand: number;
  nearWater: boolean;
  field?: FieldSpec;
};
export const sat = (n: number) => Math.min(1, Math.max(0, n));
export const byte = (n: number) => Math.round(sat(n) * 255);
const wrap = (v: number, n: number) => ((v % n) + n) % n;
export function texel(tex: Texture, u: number, v: number) {
  return tex.pixels[wrap(Math.floor(v), tex.h) * tex.w + wrap(Math.floor(u), tex.w)]!;
}
function skyAt(sky: Texture, x: number, y: number) {
  const ix = Math.floor(x),
    iy = Math.floor(y),
    f = (x - ix) * 256,
    g = (y - iy) * 256;
  return mix(
    mix(texel(sky, ix, iy), texel(sky, ix + 1, iy), f),
    mix(texel(sky, ix, iy + 1), texel(sky, ix + 1, iy + 1), f),
    g
  );
}
const bend = (p: WetPoint) => (p.kind === 'river' ? stoneFlow(p) : { deflection: 0, eddy: 0 });

const bayer4 = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5];

export interface PaintSet {
  tiles: Texture[];
  meadow: Texture;
  shingle: Texture;
  sky: Texture;
}
export type TerrainPixels = ReturnType<GroundRaster['paint']>;

// This sampler has no canvas or WebGL state. An immediate first frame, a
// worker-prepared strip and the no-worker fallback use identical terrain.
export class GroundRaster {
  private samples = new Map<number, Sample>();
  constructor(private paints: PaintSet) {}
  private sample(x: number, z: number) {
    const ix = Math.round(x * 2),
      iz = Math.round(z * 2),
      key = (ix + 2000) * 4096 + iz + 2000;
    let s = this.samples.get(key);
    if (!s) {
      const wet = waterProfile(ix / 2, iz / 2);
      const soil = wet?.course === 'ocean' ? 'sand' : landMaterial(ix / 2, iz / 2);
      const lane = roadWeight(ix / 2, iz / 2);
      s = {
        dry: materials.indexOf(soil),
        wood: soil === 'grass' ? woodlandCover(ix / 2, iz / 2) : 0,
        lane,
        rut: lane > 0.4 ? wheelWear(ix / 2, iz / 2) : 0,
        sand: soil === 'sand' || soil === 'grass' ? sandCover(ix / 2, iz / 2) : 0,
        nearWater: !!wet,
        field: soil === 'field' ? fieldAt(ix / 2, iz / 2) : undefined,
      };
      this.samples.set(key, s);
    }
    return s;
  }
  paint(bx: number, by: number) {
    if (this.samples.size > 250000) this.samples.clear();
    const n = SIZE * SIZE,
      pixels = new Uint32Array(n);
    const wetBlocks = new Uint8Array(BLOCKS * BLOCKS),
      waterPixels: number[] = [];
    const worldX = bx * SIZE,
      worldY = by * SIZE;
    const relief = terrainTile(worldX, worldY, SIZE);
    const material = new Uint8Array(n),
      course = new Uint8Array(n),
      waves = new Uint32Array(n);
    const bank = new Int16Array(n),
      uv = new Uint16Array(n),
      floorUV = new Uint16Array(n);
    const along = new Int16Array(n),
      across = new Int16Array(n),
      width = new Uint8Array(n);
    const grain = new Uint8Array(n),
      pocket = new Uint8Array(n),
      sky = new Uint32Array(n),
      land = new Uint32Array(n);
    const shearX = new Int8Array(n),
      shearY = new Int8Array(n),
      mirrorAlpha = new Uint8Array(n);
    for (let y = 0, i = 0; y < SIZE; y++)
      for (let x = 0; x < SIZE; x++, i++) {
        const sx = bx * SIZE + x,
          sy = by * SIZE + y,
          height = relief.elevation[i]!,
          planeY = sy + height * risePixels,
          wx = (planeY + sx * 0.5) / PROJECTION,
          wz = (planeY - sx * 0.5) / PROJECTION;
        const jitter = ((Math.imul(sx, 17) ^ Math.imul(sy, 53)) & 7) / 18 - 0.2;
        const sample = this.sample(wx + jitter, wz - jitter * 0.7);
        const dry = this.paints.tiles[sample.dry]!;
        pixels[i] = texel(dry, wx * 4, wz * 4);
        if (sample.wood)
          pixels[i] = mix(pixels[i]!, texel(this.paints.tiles[5]!, wx * 4, wz * 4), sample.wood * 256);
        const wet = sample.nearWater ? waterProfile(wx, wz) : null;
        const inland = wet && wet.course !== 'ocean';
        const daylight =
          0.5 +
          0.23 * Math.sin(wx * 0.15 + wz * 0.08) +
          0.18 * Math.cos(wz * 0.29 - wx * 0.07) +
          0.09 * Math.sin(wx * 0.54 + wz * 0.36);
        // World-anchored thresholds keep the same patches of grass and rock on both sides of a chunk.
        const dither = bayer4[(sx & 3) + (sy & 3) * 4]! / 16;
        const light = Math.min(4, Math.floor(daylight * 4.65 + (dither - 0.5) * 0.24)) / 4;
        if (sample.field) {
          const f = sample.field,
            p = toBuildingLocal(f, wx, wz),
            gap = cropRowSpacing[f.crop],
            position = (p.z + f.d / 2 - cropHeadland) / gap,
            ridge = sat(1 - Math.abs(position - Math.round(position)) * 2.45),
            grit = pixels[i]!,
            value = ((grit & 255) + 2 * ((grit >>> 8) & 255) + ((grit >>> 16) & 255)) / 4,
            soil = mix(rgba(78, 56, 43), rgba(163, 129, 86), value * 0.52 + light * 76 + ridge * 46),
            raised =
              f.crop === 'grain' ? rgba(156, 134, 76) : f.crop === 'greens' ? rgba(116, 131, 77) : soil,
            edge = sat(Math.min(f.w / 2 - Math.abs(p.x), f.d / 2 - Math.abs(p.z)) / 0.86 + jitter * 0.35);
          pixels[i] = mix(
            texel(this.paints.meadow, wx * 2.6, wz * 2.6),
            mix(soil, raised, ridge * 89),
            edge * 256
          );
        }
        const wild = sample.dry === 0 || (sample.dry === SAND && sample.sand < 1);
        if (wild || sample.dry === 9) {
          const blades = texel(
            this.paints.meadow,
            wx * 2.6 + 3 * Math.sin(wz * 0.26),
            wz * 2.6 + 2.7 * Math.cos(wx * 0.31)
          );
          const lush = mix(rgba(61, 98, 78), rgba(181, 192, 117), light * 240);
          const meadow = mix(blades, lush, 156 - sample.wood * 16);
          pixels[i] = mix(pixels[i]!, meadow, 216 - sample.wood * 124);
          if (sample.dry === 9) {
            const radius = Math.hypot(wx - 3, wz - 9),
              patch = sat((12.3 - radius + 0.6 * Math.sin(wz * 1.6) + jitter) / 2.65);
            const cobble = texel(this.paints.tiles[9]!, wx * 5, wz * 5);
            const value = ((cobble & 255) + ((cobble >>> 8) & 255) * 2 + ((cobble >>> 16) & 255)) * 0.25;
            pixels[i] = mix(
              pixels[i]!,
              mix(rgba(88, 93, 79), rgba(166, 161, 132), value * 1.83),
              patch * 218
            );
          }
        }
        if (sample.sand > 0) {
          const sand = texel(
            this.paints.tiles[SAND]!,
            wx * 3 + 8 * Math.sin(wz * 0.17),
            wz * 3 + 6 * Math.sin(wx * 0.24)
          );
          const fleck = texel(this.paints.shingle, wx * 3.5, wz * 3.5);
          const dune = 0.5 + 0.5 * Math.sin(wx * 1.35 + wz * 0.51 + 2.8 * Math.sin(wz * 0.16));
          const tint = mix(rgba(174, 151, 116), rgba(245, 224, 174), 87 + light * 89 + dune * 67);
          const beach = mix(mix(sand, fleck, 27), tint, 128);
          pixels[i] = mix(pixels[i]!, beach, sat(sample.sand + jitter * (1 - sample.sand) * 0.36) * 256);
        }
        const trail = texel(
          this.paints.tiles[4]!,
          wx * 3.6 + 4 * Math.sin(wz * 0.31),
          wz * 3.6 + 3 * Math.sin(wx * 0.24)
        );
        const path = mix(trail, rgba(222, 189, 132), 90 + light * 48);
        if (inland && wet.bank < 1.1) {
          const verge = sat(1 + wet.bank / 6.2),
            open = 0.5 + 0.5 * Math.sin(wet.along * 0.29 + wet.across * 0.25);
          const gravel = texel(this.paints.shingle, wx * 3.3, wz * 3.3);
          if (wild) {
            const moss = mix(rgba(61, 135, 89), rgba(174, 208, 94), light * 256);
            pixels[i] = mix(pixels[i]!, moss, verge * 68);
          }
          const shelf = sat((wet.bank + 0.72 + open * 1.6 + jitter) / 1.72);
          pixels[i] = mix(pixels[i]!, mix(gravel, path, 91), shelf * (112 + open * 91));
          const edge = wet.bank + Math.sin(wet.along * 2.8) * 0.12;
          if (edge >= -0.86 && edge < -0.58) pixels[i] = mix(pixels[i]!, rgba(172, 169, 105), 178);
          else if (edge >= -0.58 && edge < -0.12) pixels[i] = mix(pixels[i]!, rgba(75, 65, 54), 204);
          else if (edge >= -0.12 && edge < 0.22) pixels[i] = mix(gravel, rgba(143, 137, 111), 122);
        }
        if (sample.lane > 0 && wet?.course !== 'ocean') {
          const wheel = sat(Math.floor(sat((sample.lane - 0.09 + jitter * 0.24) / 0.79) * 7 + dither) / 7);
          const worn = mix(path, rgba(120, 91, 67), sample.rut * (43 + light * 27));
          const teeth = Math.sin(wx * 5.1 + Math.floor(wz * 3.2)) * 0.085;
          const edge = sample.lane + teeth;
          pixels[i] = mix(pixels[i]!, worn, edge > 0.32 ? Math.max(158, wheel * 238) : wheel * 130);
          if (edge > 0.22 && edge < 0.33 && light > 0.45)
            pixels[i] = mix(pixels[i]!, rgba(103, 125, 73), 119);
        }
        const yard = yardAt(wx, wz);
        if (yard)
          pixels[i] = yardPixel(
            yard,
            wx,
            wz,
            pixels[i]!,
            path,
            texel(this.paints.tiles[ROCK]!, wx * 7, wz * 7),
            jitter * 4
          );
        if (Math.abs(wx - 3) < 13 && Math.abs(wz - 9) < 12 && sample.dry === 9 && !yard) {
          const row = Math.floor(wz * 1.22),
            cx = wx * 0.89 + (row & 1) * 0.5;
          const u = cx - Math.floor(cx),
            v = wz * 1.22 - row;
          const mortar = u < 0.13 || v < 0.13 || u + v < 0.29;
          const face = (row * 7 + Math.floor(cx) * 13) & 3;
          const stone = mortar
            ? rgba(83, 83, 69)
            : v < 0.29
              ? rgba(175, 163, 130)
              : rgba(125 + face * 8, 122 + face * 6, 101 + face * 5);
          pixels[i] = mix(
            pixels[i]!,
            stone,
            Math.min(1, (13 - Math.abs(wx - 3)) / 4, (12 - Math.abs(wz - 9)) / 4) * 166
          );
        }
        const cliff = relief.steepness[i]!;
        if (cliff) {
          // Strata use horizontal distance and vertical metres so the rock retains grain on a sheer face.
          const seam =
            height * 1.2 + 0.32 * Math.sin(wx * 0.35 + wz * 0.21) + 0.08 * Math.sin(wx * 1.13 - wz * 0.61);
          const band = seam - Math.floor(seam);
          const rock = texel(
            this.paints.shingle,
            (wx - wz) * 2.6 + height * 0.65,
            height * 5.7 + Math.sin(wx * 0.37) * 1.55
          );
          const value = ((rock & 255) + ((rock >>> 8) & 255) * 2 + ((rock >>> 16) & 255)) / 4;
          const patina = mix(
            rgba(56, 66, 70),
            rgba(190, 172, 139),
            (value - 32) * 1.49 + (band < 0.15 ? -45 : band > 0.82 ? 25 : 0)
          );
          const flute = Math.floor((wx - wz) * 2.7 + Math.floor(height * 0.8) * 0.44);
          const face = ((flute % 7) + 7) % 7;
          const carved =
            band < 0.16
              ? rgba(69, 66, 61)
              : band > 0.87
                ? rgba(177, 157, 118)
                : face < 2
                  ? rgba(98, 91, 81)
                  : face < 5
                    ? rgba(131, 119, 98)
                    : rgba(155, 140, 113);
          const faceInk = mix(patina, carved, 169);
          pixels[i] = mix(pixels[i]!, faceInk, cliff * (0.97 - sample.lane * 0.47));
          if (cliff > 138) {
            if (relief.crest[i] === 1) pixels[i] = mix(pixels[i]!, rgba(207, 185, 133), 217);
            if (relief.crest[i] === 2) pixels[i] = mix(pixels[i]!, rgba(62, 62, 54), 193);
          }
        }
        const tone = Math.round(relief.light[i]! / 22 + (dither - 0.5) * 0.17) * 22;
        if (tone)
          pixels[i] =
            tone > 0
              ? mix(pixels[i]!, rgba(250, 225, 156), tone)
              : mix(pixels[i]!, rgba(35, 48, 70), -tone * 1.3);
        const treeShadow = inland ? canopyShade(wx, wz) : 0;
        if (treeShadow) pixels[i] = mix(pixels[i]!, rgba(30, 76, 80), treeShadow * 175);
        if (!wet || wet.bank < -1.65) continue;
        const ocean = wet.course === 'ocean',
          stone = bend(wet);
        const mat = materials.indexOf(wet.kind),
          tex = this.paints.tiles[mat]!;
        const sxTex = sx * 0.72 + 8.1 * Math.sin(wz * 0.18 + wx * 0.09),
          syTex = sy * 0.93 + 5.2 * Math.cos(wx * 0.2 + wz * 0.11);
        const u = ocean ? sxTex : wet.across * 5.5,
          v = ocean ? syTex : wet.along * 3.1;
        material[i] = mat;
        course[i] = coursesInFrame.indexOf(wet.course);
        uv[i] = wrap(Math.floor(v), tex.h) * tex.w + wrap(Math.floor(u), tex.w);
        const bed = ocean ? this.paints.tiles[SAND]! : this.paints.shingle;
        bank[i] = Math.round(Math.min(80, wet.bank) * 64);
        waves[i] = seaPhases(wx, wz, wet.bank);
        const sourceDist = Math.hypot(wx + 8.8, wz + 92.5);
        along[i] = Math.round((wet.kind === 'pool' ? sourceDist : wet.along) * 64);
        across[i] = Math.round((wet.across + stone.deflection) * 64);
        width[i] = Math.min(255, Math.round(wet.halfWidth * 24));
        const noise =
          0.5 +
          0.22 * Math.sin(wx * 0.64 + wz * 0.78 + 2.1 * Math.sin(wz * 0.39)) +
          0.15 * Math.cos(wx * 1.27 - wz * 0.41) +
          0.09 * Math.sin(wx * 2.8 + wz * 1.72);
        grain[i] = byte(noise);
        // Follow the refracted view ray down to the riverbed. Surface rings and pebbles occupy different planes.
        const offset = bedDepth(wet.bank, wet.halfWidth, ocean, noise) * 0.86;
        floorUV[i] =
          wrap(Math.floor((wz - offset) * 3.8), bed.h) * bed.w + wrap(Math.floor((wx - offset) * 3.8), bed.w);
        pocket[i] = byte(stone.eddy);
        land[i] = pixels[i]!;
        const skyColor = skyAt(this.paints.sky, sx / 25 + 0.65 * Math.sin(wz * 0.13), sy / 23);
        sky[i] =
          (skyColor & 0xffffff) |
          (Math.round(255 * (ocean ? 0 : Math.max(bridgeShade(wx, wz), treeShadow))) << 24);
        wetBlocks[((y / BLOCK) | 0) * BLOCKS + ((x / BLOCK) | 0)] = 1;
        waterPixels.push(i);
      }
    return {
      pixels,
      elevations: relief.elevation,
      material,
      course,
      waves,
      bank,
      uv,
      floorUV,
      along,
      across,
      width,
      grain,
      pocket,
      sky,
      land,
      shearX,
      shearY,
      mirrorAlpha,
      wetBlocks,
      waterPixels: Uint16Array.from(waterPixels),
    };
  }
}
