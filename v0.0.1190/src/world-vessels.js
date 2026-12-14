/**
 * Physical 3D Six-Realms World Presence for Tervain 0.0.1190:
 * 1. Physical 3D Sea-Wharf Landing Pier & Sky-Barge Mooring Mast on walkable Westbank ground,
 * 2. Live 3D Caravel & 3D Wind Sky-Barge that physically approach, dock alongside the pier/mast,
 *    extend gangplanks during their real-time WoW boarding window, and cast off to sea/sky,
 * 3. Living 3D Continent Envoy NPC, 6 Swappable 3D Regional Architectural Monuments, and the
 *    3D Six-Lantern Concord Ring lighting up as continents unite,
 * 4. 3D Multi-Ridge Aerial Perspective Horizon Ring (Witcher 3 Remastered craft) transforming
 *    the distant mountains, domes, lighthouses, volcanoes, atolls, and astral rifts per continent!
 */

import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry } from './art.js';
import { box, beam, lantern, material, part } from './models.js';
import { REALMS, REALM_BY_ID } from './six-realms.js';

export const REALM_STATIONS = {
  'sea-wharf': {
    id: 'sea-wharf',
    x: -1.65,
    z: 11.35,
    approachX: -2.55,
    approachZ: 11.15,
    reach: 2.25,
    radius: 0.92,
    lift: 1.45,
  },
  'sky-mast': {
    id: 'sky-mast',
    x: -5.85,
    z: -11.15,
    approachX: -6.45,
    approachZ: -10.3,
    reach: 2.35,
    radius: 0.95,
    lift: 2.25,
  },
  'realm-envoy': {
    id: 'realm-envoy',
    x: -3.75,
    z: 11.25,
    approachX: -3.75,
    approachZ: 10.25,
    reach: 2.15,
    radius: 0.65,
    lift: 1.65,
  },
};

function disableShadowAndPick(root) {
  root.traverse((obj) => {
    if (obj.isMesh) {
      obj.castShadow = false;
      obj.receiveShadow = false;
    }
  });
}

function batchStaticParts(root, { castShadow = false, receiveShadow = false } = {}) {
  root.updateMatrixWorld(true);
  const worldInverse = root.matrixWorld.clone().invert();
  const batches = new Map();
  const drop = [];
  root.traverse((o) => {
    if (!o.isMesh || !o.userData.tervainPart || o.userData.dynamicPart) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(worldInverse.clone().multiply(o.matrixWorld));
    for (const key of Object.keys(g.attributes)) {
      if (!['position', 'normal', 'color'].includes(key)) g.deleteAttribute(key);
    }
    if (!g.hasAttribute('color') && o.material?.userData?.swatch) {
      paintGeometry(g, o.material.userData.swatch);
    }
    const list = batches.get(o.material) ?? [];
    list.push(g);
    batches.set(o.material, list);
    drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
  for (const [mat, geometries] of batches) {
    const merged = mergeGeometries(geometries);
    const mesh = new T.Mesh(merged, mat);
    mesh.castShadow = castShadow;
    mesh.receiveShadow = receiveShadow;
    root.add(mesh);
    for (const g of geometries) g.dispose();
  }
}

function buildSkyBarge() {
  const root = new T.Group();
  root.name = 'Sky-Barge Cloudspire';

  const envelopeGeo = new T.SphereGeometry(1, 14, 10);
  part(root, envelopeGeo, 'Linen', 0, 2.35, 0, 1.38, 1.12, 3.35);
  const bandGeo = new T.CylinderGeometry(1.39, 1.39, 0.34, 14);
  bandGeo.rotateX(Math.PI / 2);
  part(root, bandGeo, 'Ochre', 0, 2.35, 0.45, 0.99, 0.81, 1);
  part(root, bandGeo, 'Cloak', 0, 2.35, -0.55, 0.97, 0.79, 1);

  box(root, 'Brass', 0, 1.32, 0, 0.14, 0.12, 5.1);
  box(root, 'Ochre', 0, 2.95, -2.75, 0.08, 1.25, 1.35);
  box(root, 'Canvas', 0, 2.35, -2.85, 2.15, 0.08, 1.15);

  for (const sx of [-0.62, 0.62]) {
    for (const sz of [-1.25, 1.15]) {
      beam(root, 'Rope', [sx * 1.3, 1.55, sz], [sx * 0.78, 0.34, sz * 0.82], 0.04);
    }
  }

  box(root, 'WoodDark', 0, 0.0, 0, 1.18, 0.56, 2.85);
  box(root, 'WoodLight', 0, 0.32, 0, 1.28, 0.12, 2.98);
  box(root, 'Wood', 0, 0.54, 1.35, 0.82, 0.38, 0.58);
  box(root, 'GlowAmber', 0, 0.52, -1.48, 0.28, 0.34, 0.28);
  for (const side of [-1, 1]) {
    beam(root, 'Brass', [side * 0.58, 0.18, -0.35], [side * 1.18, 0.22, -0.35], 0.06);
  }
  batchStaticParts(root);

  // Retractable boarding catwalk extending port-side (-X) to the Mooring Mast platform when docked
  const gangplank = new T.Group();
  box(gangplank, 'WoodLight', -0.95, 0.12, 0.1, 1.15, 0.07, 0.48);
  beam(gangplank, 'Rope', [-0.4, 0.48, 0.32], [-1.48, 0.48, 0.32], 0.028);
  beam(gangplank, 'Rope', [-0.4, 0.48, -0.12], [-1.48, 0.48, -0.12], 0.028);
  batchStaticParts(gangplank);
  gangplank.visible = false;
  root.add(gangplank);

  const rotors = [];
  for (const side of [-1, 1]) {
    const hub = new T.Group();
    hub.position.set(side * 1.2, 0.22, -0.35);
    box(hub, 'WoodLight', 0, 0, 0, 0.07, 1.18, 0.14);
    box(hub, 'WoodLight', 0, 0, 0, 0.07, 0.14, 1.18);
    box(hub, 'Brass', 0, 0, 0, 0.16, 0.16, 0.16);
    batchStaticParts(hub);
    root.add(hub);
    rotors.push(hub);
  }

  const pickProxy = new T.Mesh(new T.BoxGeometry(2.5, 3.4, 4.5));
  pickProxy.position.set(0, 1.4, 0);
  pickProxy.visible = false;
  pickProxy.userData.realmStation = 'sky-mast';
  root.add(pickProxy);

  disableShadowAndPick(root);
  return { root, rotors, gangplank, pickProxy };
}

function buildCoastalCaravel() {
  const root = new T.Group();
  root.name = 'Caravel HMS Bellwether';

  box(root, 'WoodDark', 0, 0.22, 0, 1.52, 0.62, 4.15);
  box(root, 'Wood', 0, 0.58, -0.15, 1.62, 0.24, 4.32);
  box(root, 'WoodLight', 0, 0.92, -1.35, 1.48, 0.52, 1.55);
  beam(root, 'Wood', [0, 0.68, 1.95], [0, 1.26, 3.25], 0.09);

  beam(root, 'WoodDark', [0, 0.5, 0.12], [0, 4.85, 0.12], 0.12);
  beam(root, 'WoodDark', [0, 0.5, 1.38], [0, 3.65, 1.38], 0.09);

  beam(root, 'Wood', [-1.62, 3.72, 0.22], [1.62, 3.72, 0.22], 0.07);
  box(root, 'Linen', 0, 2.65, 0.28, 3.02, 2.05, 0.09);
  box(root, 'Ochre', 0, 2.65, 0.31, 3.04, 0.36, 0.10);
  box(root, 'Cloak', 0, 4.78, -0.16, 0.08, 0.34, 0.92);

  beam(root, 'Wood', [-1.12, 2.95, 1.46], [1.12, 2.95, 1.46], 0.06);
  box(root, 'Canvas', 0, 2.2, 1.52, 2.05, 1.4, 0.08);
  box(root, 'GlowAmber', 0, 1.45, -2.18, 0.26, 0.32, 0.26);
  batchStaticParts(root);

  // Timber boarding gangplank extending port-side (-X) onto the Sea-Wharf pier head when docked!
  const gangplank = new T.Group();
  box(gangplank, 'WoodLight', -1.12, 0.62, 0.15, 1.24, 0.07, 0.54);
  box(gangplank, 'Brass', -1.68, 0.66, 0.15, 0.12, 0.06, 0.56);
  batchStaticParts(gangplank);
  gangplank.visible = false;
  root.add(gangplank);

  const pickProxy = new T.Mesh(new T.BoxGeometry(2.2, 3.6, 4.5));
  pickProxy.position.set(0, 1.65, 0);
  pickProxy.visible = false;
  pickProxy.userData.realmStation = 'sea-wharf';
  root.add(pickProxy);

  disableShadowAndPick(root);
  return { root, gangplank, pickProxy };
}

function buildSeaWharf(core, softwareRenderer = false) {
  const group = new T.Group();
  group.name = 'Six-Realms Sea-Wharf Landing';
  const baseZ = REALM_STATIONS['sea-wharf'].z;
  const deckY = Math.max(core ? core.Height(-1.85, baseZ) + 0.12 : 0.48, 0.44);
  const shadows = !softwareRenderer;

  // Timber pier trestles & planks stepping out from (-2.35, 11.35) to (+0.38, 11.35)
  for (let px = -2.2; px <= 0.36; px += 0.32) {
    box(group, px % 0.64 < 0.32 ? 'Wood' : 'WoodLight', px, deckY, baseZ, 0.28, 0.08, 1.38);
  }
  for (const px of [-2.1, -1.25, -0.4, 0.32]) {
    for (const dz of [-0.56, 0.56]) {
      const ground = core ? core.Height(px, baseZ + dz) : -0.2;
      const h = Math.max(0.5, deckY - ground + 0.35);
      box(group, 'WoodDark', px, deckY - h * 0.5 + 0.12, baseZ + dz, 0.14, h, 0.14);
    }
  }
  // Mooring bollards, rope coil & signal post with dynamic boarding beacon
  box(group, 'WoodDark', 0.26, deckY + 0.24, baseZ - 0.54, 0.18, 0.42, 0.18);
  box(group, 'WoodDark', 0.26, deckY + 0.24, baseZ + 0.54, 0.18, 0.42, 0.18);
  part(group, new T.TorusGeometry(0.18, 0.055, 6, 12), 'Rope', -0.2, deckY + 0.08, baseZ - 0.44, 1, 1, 1).rotation.x = Math.PI / 2;

  beam(group, 'WoodDark', [-1.95, deckY, baseZ - 0.58], [-1.95, deckY + 2.35, baseZ - 0.58], 0.10);
  beam(group, 'Wood', [-1.95, deckY + 2.18, baseZ - 0.58], [-1.48, deckY + 2.18, baseZ - 0.58], 0.06);
  lantern(group, -1.5, deckY + 1.94, baseZ - 0.58, 0.88);
  batchStaticParts(group, { castShadow: shadows, receiveShadow: shadows });

  const beacon = box(group, 'GlowCyan', 0.26, deckY + 0.52, baseZ + 0.54, 0.16, 0.18, 0.16);
  beacon.castShadow = false;
  beacon.receiveShadow = false;
  beacon.visible = false;

  return { group, deckY, beacon };
}

function buildSkyMooringMast(core, softwareRenderer = false) {
  const group = new T.Group();
  group.name = 'Six-Realms Sky-Barge Mooring Mast';
  const { x, z } = REALM_STATIONS['sky-mast'];
  const y0 = core ? core.Height(x, z) : 0.65;
  const shadows = !softwareRenderer;

  // Stone foundation plinth
  box(group, 'StoneDark', x, y0 + 0.14, z, 1.65, 0.28, 1.65);
  box(group, 'Stone', x, y0 + 0.32, z, 1.38, 0.14, 1.38);

  // Four corner timber-lattice legs tapering up to the sky-deck at y0 + 3.25
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      beam(group, 'WoodDark', [x + sx * 0.56, y0 + 0.36, z + sz * 0.56], [x + sx * 0.38, y0 + 3.25, z + sz * 0.38], 0.09);
    }
  }
  // Cross-bracing & ladder rungs
  for (const h of [1.25, 2.25]) {
    beam(group, 'Wood', [x - 0.48, y0 + h, z - 0.48], [x + 0.48, y0 + h, z - 0.48], 0.055);
    beam(group, 'Wood', [x - 0.48, y0 + h, z + 0.48], [x + 0.48, y0 + h, z + 0.48], 0.055);
  }
  for (let r = 0; r < 8; r++) {
    box(group, 'WoodLight', x - 0.46, y0 + 0.65 + r * 0.34, z, 0.06, 0.04, 0.42);
  }

  // Upper timber mooring platform & brass docking spire
  box(group, 'WoodLight', x, y0 + 3.28, z, 1.36, 0.10, 1.36);
  beam(group, 'Brass', [x, y0 + 3.32, z], [x, y0 + 4.35, z], 0.075);
  lantern(group, x + 0.55, y0 + 3.02, z + 0.55, 0.84);
  batchStaticParts(group, { castShadow: shadows, receiveShadow: shadows });

  const beacon = box(group, 'GlowCyan', x, y0 + 4.44, z, 0.22, 0.24, 0.22);
  beacon.castShadow = false;
  beacon.receiveShadow = false;

  return { group, topY: y0 + 3.3, beacon };
}

function buildEnvoyOutpost(core, models, softwareRenderer = false) {
  const root = new T.Group();
  root.name = 'Six-Realms Envoy Outpost';
  const { x, z } = REALM_STATIONS['realm-envoy'];
  const y0 = core ? core.Height(x, z) : 0.55;
  const shadows = !softwareRenderer;

  // Low circular stone compass dais & 6 Concord stone pillars (merged into 3 static draw calls)
  const cyl = new T.CylinderGeometry(1.35, 1.48, 0.14, 12);
  part(root, cyl, 'Cobble', x, y0 + 0.07, z, 1, 1, 1);
  part(root, new T.CylinderGeometry(0.95, 1.0, 0.06, 12), 'Sandstone', x, y0 + 0.15, z, 1, 1, 1);

  const pillarCoords = REALMS.map((realm, idx) => {
    const angle = Math.PI * (0.82 + (idx / 5) * 1.36);
    const px = x + Math.cos(angle) * 1.52;
    const pz = z + Math.sin(angle) * 1.52;
    const py = core ? core.Height(px, pz) : y0;
    box(root, 'StoneDark', px, py + 0.34, pz, 0.24, 0.68, 0.24);
    box(root, 'Brass', px, py + 0.70, pz, 0.28, 0.06, 0.28);
    return { realm, idx, px, py, pz };
  });
  batchStaticParts(root, { castShadow: shadows, receiveShadow: shadows });

  const concordFlames = new Map();
  const flameSwatches = ['GlowCyan', 'GlowAmber', 'Flame', 'Ember', 'GlowCyan', 'GlowViolet'];
  for (const { realm, idx, px, py, pz } of pillarCoords) {
    const flame = box(root, flameSwatches[idx], px, py + 0.84, pz, 0.15, 0.22, 0.15);
    flame.castShadow = false;
    flame.receiveShadow = false;
    flame.visible = realm.id === 'mainland';
    concordFlames.set(realm.id, flame);
  }

  // Rigged animated 3D Envoy Actor (re-dressed cleanly per continent!)
  const actor = models.make('reeve', { animated: true });
  actor.position.set(x, y0 + 0.16, z);
  actor.rotation.y = 0.25;
  const mantle = box(actor, 'Cloak', 0, 1.30, -0.02, 0.42, 0.10, 0.30);
  const crest = box(actor, 'Ochre', 0, 1.18, 0.15, 0.11, 0.13, 0.04);
  mantle.castShadow = crest.castShadow = false;
  mantle.receiveShadow = crest.receiveShadow = false;
  root.add(actor);

  // Six swappable 3D Regional Monuments right beside the dais at (x - 1.58, z + 0.38)
  const mx = x - 1.58;
  const mz = z + 0.38;
  const my = core ? core.Height(mx, mz) : y0;
  const monuments = new Map();
  const oct = new T.OctahedronGeometry(1, 0);

  // 1. Ward-Basin: Runic Storm-Dome Obelisk & Iron Ore-Cart
  const wb = new T.Group();
  part(wb, oct, 'CaveStone', mx, my + 0.78, mz, 0.36, 0.92, 0.32);
  part(wb, oct, 'GlowCyan', mx + 0.04, my + 0.95, mz + 0.04, 0.15, 0.55, 0.15);
  box(wb, 'WoodDark', mx + 0.58, my + 0.24, mz + 0.22, 0.52, 0.30, 0.38);
  part(wb, oct, 'CapNight', mx + 0.58, my + 0.44, mz + 0.22, 0.18, 0.14, 0.16);
  monuments.set('ward-basin', wb);

  // 2. Khorin Reach: Stone Harbor Signal Brazier & Paladin Shield-Stand
  const kr = new T.Group();
  box(kr, 'Stone', mx, my + 0.46, mz, 0.44, 0.92, 0.44);
  box(kr, 'IronDark', mx, my + 0.96, mz, 0.52, 0.12, 0.52);
  part(kr, oct, 'Flame', mx, my + 1.14, mz, 0.20, 0.28, 0.20);
  box(kr, 'ClothBlue', mx + 0.54, my + 0.52, mz + 0.15, 0.34, 0.52, 0.08);
  box(kr, 'Gold', mx + 0.54, my + 0.54, mz + 0.20, 0.12, 0.24, 0.04);
  monuments.set('khorin-reach', kr);

  // 3. Mainland: Accord Banner Standard & Brass Astrolabe Table
  const ml = new T.Group();
  beam(ml, 'WoodDark', [mx, my, mz], [mx, my + 2.35, mz], 0.075);
  box(ml, 'Cloak', mx + 0.24, my + 1.82, mz, 0.44, 0.72, 0.05);
  box(ml, 'Ochre', mx + 0.24, my + 1.82, mz + 0.03, 0.45, 0.12, 0.04);
  box(ml, 'Wood', mx + 0.55, my + 0.38, mz + 0.22, 0.54, 0.08, 0.42);
  box(ml, 'WoodDark', mx + 0.55, my + 0.18, mz + 0.22, 0.12, 0.36, 0.12);
  part(ml, new T.TorusGeometry(0.14, 0.025, 6, 12), 'Brass', mx + 0.55, my + 0.56, mz + 0.22, 1, 1, 1);
  monuments.set('mainland', ml);

  // 4. Caldera Isle: Basalt Volcano Shrine & Five-Crystal Amber Lectern
  const ci = new T.Group();
  part(ci, oct, 'Coal', mx, my + 0.48, mz, 0.52, 0.62, 0.48);
  part(ci, oct, 'Ember', mx, my + 0.88, mz, 0.20, 0.32, 0.20);
  box(ci, 'ClothRed', mx + 0.56, my + 0.42, mz + 0.18, 0.36, 0.68, 0.28);
  box(ci, 'GlowAmber', mx + 0.56, my + 0.82, mz + 0.18, 0.22, 0.12, 0.18);
  monuments.set('caldera-isle', ci);

  // 5. Pale Archipelagos: Corsair Bronze Cannon Bastion & Turquoise Coral Totem
  const pa = new T.Group();
  box(pa, 'WoodDark', mx + 0.12, my + 0.22, mz, 0.48, 0.32, 0.68);
  beam(pa, 'Bronze', [mx + 0.12, my + 0.42, mz - 0.25], [mx + 0.12, my + 0.52, mz + 0.58], 0.13);
  part(pa, oct, 'GlowCyan', mx - 0.42, my + 0.62, mz + 0.18, 0.22, 0.68, 0.20);
  beam(pa, 'Bark', [mx + 0.62, my, mz - 0.25], [mx + 0.78, my + 1.85, mz - 0.12], 0.08);
  box(pa, 'LeafBirch', mx + 0.82, my + 1.9, mz - 0.12, 0.88, 0.10, 0.32);
  box(pa, 'LeafApple', mx + 0.82, my + 1.9, mz - 0.12, 0.32, 0.10, 0.88);
  monuments.set('pale-archipelago', pa);

  // 6. Rift Isles: Floating Rotating Astral Crystal Pylon & Silver-Glass Beacon
  const ri = new T.Group();
  box(ri, 'StoneDark', mx, my + 0.20, mz, 0.48, 0.40, 0.48);
  const floatingCrystal = part(ri, oct, 'GlowViolet', mx, my + 1.25, mz, 0.26, 0.58, 0.26);
  floatingCrystal.userData.dynamicPart = true;
  floatingCrystal.castShadow = false;
  floatingCrystal.receiveShadow = false;
  beam(ri, 'Steel', [mx + 0.58, my, mz + 0.18], [mx + 0.58, my + 1.65, mz + 0.18], 0.065);
  box(ri, 'SpiritGlow', mx + 0.58, my + 1.76, mz + 0.18, 0.20, 0.26, 0.20);
  monuments.set('rift-isles', ri);

  for (const [id, g] of monuments) {
    batchStaticParts(g, { castShadow: shadows, receiveShadow: shadows });
    g.visible = id === 'mainland';
    root.add(g);
  }

  return { root, actor, mantle, crest, concordFlames, monuments, floatingCrystal, baseY: my };
}

/**
 * Builds 6 lightweight vertex-colored 3D Distant Horizon Panorama Rings (radius 72..92m)
 * inspired by Witcher 3 Remastered's layered aerial perspective mountain & sea horizons.
 * Only the active continent's horizon group is visible (1 draw call, zero shadows, zero picking).
 */
function buildWorldHorizons() {
  const container = new T.Group();
  container.name = 'Six-Realms Distant Horizons';
  const horizons = new Map();

  const configs = {
    'ward-basin': { ridgeA: '#3f4954', ridgeB: '#596775', peakScale: 1.45, dome: true },
    'khorin-reach': { ridgeA: '#465a63', ridgeB: '#6d8791', peakScale: 1.05, lighthouse: true },
    mainland: { ridgeA: '#4d6153', ridgeB: '#738c7e', peakScale: 0.95, snowSector: true },
    'caldera-isle': { ridgeA: '#432d2b', ridgeB: '#784c3a', peakScale: 1.35, volcano: true },
    'pale-archipelago': { ridgeA: '#2d6873', ridgeB: '#66a39e', peakScale: 0.58, islands: true },
    'rift-isles': { ridgeA: '#2b2845', ridgeB: '#514978', peakScale: 1.3, rift: true },
  };

  for (const [id, cfg] of Object.entries(configs)) {
    const group = new T.Group();
    const verts = [];
    const cols = [];
    const cBase = new T.Color(cfg.ridgeA);
    const cTip = new T.Color(cfg.ridgeB);
    const cSnow = new T.Color('#dcebf2');
    const segs = 48;
    const radius = 82;

    for (let i = 0; i < segs; i++) {
      if (cfg.islands && i % 5 >= 3) continue; // Open tropical ocean channels between atolls!
      const a0 = (i / segs) * Math.PI * 2;
      const a1 = ((i + 1) / segs) * Math.PI * 2;
      const am = (a0 + a1) * 0.5;
      const h = (5.5 + 4.5 * Math.abs(Math.sin(i * 1.7 + 0.4)) + 2.8 * Math.cos(i * 2.9)) * cfg.peakScale;
      const x0 = Math.cos(a0) * radius;
      const z0 = Math.sin(a0) * radius;
      const x1 = Math.cos(a1) * radius;
      const z1 = Math.sin(a1) * radius;
      const xm = Math.cos(am) * (radius - 2.5);
      const zm = Math.sin(am) * (radius - 2.5);

      const snowy = cfg.snowSector && xm > 18 && zm < -18;
      const topCol = snowy ? cSnow : cTip;

      verts.push(x0, -2.5, z0, x1, -2.5, z1, xm, h, zm);
      cols.push(cBase.r, cBase.g, cBase.b, cBase.r, cBase.g, cBase.b, topCol.r, topCol.g, topCol.b);
    }

    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
    geo.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
    geo.computeVertexNormals();
    const mesh = new T.Mesh(
      geo,
      new T.MeshBasicMaterial({ vertexColors: true, side: T.DoubleSide, fog: true }),
    );
    group.add(mesh);

    // Continent-signature distant horizon landmark!
    if (cfg.dome) {
      const domeMat = new T.MeshBasicMaterial({
        color: '#8cc8ff',
        wireframe: true,
        transparent: true,
        opacity: 0.14,
        fog: false,
      });
      const dome = new T.Mesh(new T.SphereGeometry(78, 16, 10, 0, Math.PI * 2, 0, Math.PI * 0.46), domeMat);
      group.add(dome);
    } else if (cfg.lighthouse) {
      const tower = new T.Mesh(
        new T.CylinderGeometry(1.1, 1.7, 15, 8),
        new T.MeshBasicMaterial({ color: '#8b8579' }),
      );
      tower.position.set(42, 6, -64);
      const lamp = new T.Mesh(
        new T.SphereGeometry(1.4, 8, 6),
        new T.MeshBasicMaterial({ color: '#ffe094', fog: false }),
      );
      lamp.position.set(42, 14.2, -64);
      group.add(tower, lamp);
    } else if (cfg.volcano) {
      const cone = new T.Mesh(
        new T.ConeGeometry(22, 28, 12, 1, true),
        new T.MeshBasicMaterial({ color: '#3b2420', side: T.DoubleSide }),
      );
      cone.position.set(-34, 11, -66);
      const crater = new T.Mesh(
        new T.RingGeometry(2.5, 6.4, 12),
        new T.MeshBasicMaterial({ color: '#ff7b33', side: T.DoubleSide, fog: false }),
      );
      crater.position.set(-34, 24.5, -66);
      crater.rotation.x = Math.PI * 0.42;
      group.add(cone, crater);
    } else if (cfg.rift) {
      const tear = new T.Mesh(
        new T.OctahedronGeometry(1, 0),
        new T.MeshBasicMaterial({ color: '#c494ff', transparent: true, opacity: 0.72, fog: false }),
      );
      tear.position.set(48, 24, -56);
      tear.scale.set(3.2, 14.5, 2.2);
      group.add(tear);
    }

    disableShadowAndPick(group);
    group.visible = id === 'mainland';
    container.add(group);
    horizons.set(id, group);
  }

  return { container, horizons };
}

export class WorldVessels {
  constructor(scene, core = null, models = null, softwareRenderer = false) {
    this.core = core;
    this.softwareRenderer = softwareRenderer;
    this.currentRealmId = 'mainland';
    this.activeSeaVessel = null;
    this.activeSkyVessel = null;
    this._posedEnvoy = false;

    this.skyBarge = buildSkyBarge();
    this.caravel = buildCoastalCaravel();
    this.skyBarge.root.scale.setScalar(1.02);
    this.caravel.root.scale.setScalar(0.88);
    scene.add(this.skyBarge.root, this.caravel.root);

    this.horizons = buildWorldHorizons();
    scene.add(this.horizons.container);

    this.pickProxies = [];
    this.stationVisuals = new Map();

    if (core && models) {
      this.wharf = buildSeaWharf(core, softwareRenderer);
      this.mast = buildSkyMooringMast(core, softwareRenderer);
      this.outpost = buildEnvoyOutpost(core, models, softwareRenderer);
      scene.add(this.wharf.group, this.mast.group, this.outpost.root);
      this.stationVisuals.set('sea-wharf', this.wharf.group);
      this.stationVisuals.set('sky-mast', this.mast.group);
      this.stationVisuals.set('realm-envoy', this.outpost.actor);

      // Generous invisible raycast pick proxies for mouse hover, click, touch, and nearby F
      for (const st of Object.values(REALM_STATIONS)) {
        const y = core.Height(st.x, st.z);
        const h = st.id === 'sky-mast' ? 3.8 : 2.2;
        const w = st.id === 'realm-envoy' ? 1.3 : 2.3;
        const proxy = new T.Mesh(new T.BoxGeometry(w, h, w));
        proxy.position.set(st.x, y + h * 0.5, st.z);
        proxy.visible = false;
        proxy.userData.realmStation = st.id;
        scene.add(proxy);
        this.pickProxies.push(proxy);
      }
    }
  }

  activePickProxies() {
    if (!this.pickProxies.length) return [];
    const list = [...this.pickProxies];
    if (this.activeSeaVessel?.canBoardNow && this.caravel?.pickProxy) {
      list.push(this.caravel.pickProxy);
    }
    if (this.activeSkyVessel?.canBoardNow && this.skyBarge?.pickProxy) {
      list.push(this.skyBarge.pickProxy);
    }
    return list;
  }

  setRealm(realmId, chronicleSnap = null) {
    if (!REALM_BY_ID.has(realmId)) return;
    this.currentRealmId = realmId;
    for (const [id, group] of this.horizons.horizons) {
      group.visible = id === realmId;
    }
    if (!this.outpost) return;
    for (const [id, mon] of this.outpost.monuments) {
      mon.visible = id === realmId;
    }
    const realm = REALM_BY_ID.get(realmId);
    if (realm?.envoy) {
      this.outpost.mantle.material = material(realm.envoy.cloak);
      this.outpost.crest.material = material(realm.envoy.accent);
    }
    if (chronicleSnap?.continentStandings) {
      for (const [id, flame] of this.outpost.concordFlames) {
        flame.visible = Boolean(chronicleSnap.continentStandings[id]?.kindled);
      }
    }
  }

  syncConcord(chronicleSnap) {
    if (!this.outpost || !chronicleSnap?.continentStandings) return;
    for (const [id, flame] of this.outpost.concordFlames) {
      flame.visible = Boolean(chronicleSnap.continentStandings[id]?.kindled);
    }
  }

  talkEnvoy(durationSeconds = 2.2, nowT = 0) {
    if (this.outpost?.actor) {
      this.outpost.actor.userData.talkUntil = nowT + durationSeconds;
    }
  }

  frame(t, dt, transit = null, reduced = false, heroState = null) {
    // Update Envoy animation & floating Rift crystal (skip distant CPU bone skinning under SwiftShader)
    if (this.outpost) {
      const { actor, floatingCrystal, baseY } = this.outpost;
      const talking = t < (actor.userData.talkUntil ?? 0);
      let heroDist = Infinity;
      if (heroState) {
        const dx = heroState.x - actor.position.x;
        const dz = heroState.z - actor.position.z;
        heroDist = Math.hypot(dx, dz);
        const near = heroDist < 5.2 || talking;
        const desired = near ? Math.atan2(dx, dz) : 0.25;
        const turn = Math.atan2(Math.sin(desired - actor.rotation.y), Math.cos(desired - actor.rotation.y));
        actor.rotation.y += turn * (1 - Math.exp(-7 * dt));
      }
      if (!this.softwareRenderer || !this._posedEnvoy || talking || heroDist < 12) {
        actor.userData.animate?.(talking ? 'talk' : 'idle', dt, undefined, 1, {
          reduced,
          conversing: talking,
        });
        this._posedEnvoy = true;
      }
      if (floatingCrystal && this.outpost.monuments.get('rift-isles')?.visible && !reduced) {
        floatingCrystal.rotation.y = t * 0.9;
        floatingCrystal.position.y = baseY + 1.25 + Math.sin(t * 1.8) * 0.12;
      }
    }

    // Evaluate live schedule for the current continent so 3D Ships & Sky-Barges physically dock!
    const schedule = transit?.scheduleForRealm ? transit.scheduleForRealm(this.currentRealmId) : [];
    const sea = schedule.find((v) => v.kind === 'ship') ?? null;
    const air = schedule.find((v) => v.kind === 'airship') ?? null;
    this.activeSeaVessel = sea;
    this.activeSkyVessel = air;

    // === 1. 3D SEA-GALLEON / CARAVEL PHYSICAL DOCKING AT SEA-WHARF ===
    if (sea && this.wharf) {
      const dockX = 1.52;
      const dockZ = REALM_STATIONS['sea-wharf'].z + 0.1;
      this.wharf.beacon.visible = sea.canBoardNow;
      this.caravel.gangplank.visible = sea.canBoardNow;

      if (sea.canBoardNow) {
        const bob = reduced ? 0 : Math.sin(t * 1.35) * 0.04;
        this.caravel.root.position.set(dockX, -0.06 + bob, dockZ);
        this.caravel.root.rotation.set(0, 0, reduced ? 0 : Math.sin(t * 0.95) * 0.025);
      } else {
        // Approach smoothly in last 10s before arrival; sail away in first 10s after departure
        const arrivingFactor = sea.waitSeconds < 12 ? 1 - sea.waitSeconds / 12 : 0;
        const distOut = arrivingFactor > 0
          ? (1 - arrivingFactor * arrivingFactor) * 20.0
          : 12.0 + 9.0 * Math.sin(t * 0.12);
        const sx = dockX + distOut * 0.32;
        const sz = dockZ + distOut;
        const sy = -0.08 + (reduced ? 0 : Math.sin(t * 1.2) * 0.055);
        this.caravel.root.position.set(sx, sy, sz);
        this.caravel.root.rotation.y = arrivingFactor > 0 ? -0.28 * (1 - arrivingFactor) : Math.PI * 0.85;
        this.caravel.root.rotation.z = reduced ? 0 : Math.sin(t * 0.92) * 0.04;
      }
    } else {
      const phase = reduced ? 0.28 : (transit?.clock ?? t);
      const seaAngle = ((phase % 84) / 84) * Math.PI * 2;
      this.caravel.root.position.set(
        2.0 + Math.sin(seaAngle) * 21.0,
        -0.08 + (reduced ? 0 : Math.sin(t * 1.15) * 0.06),
        22.8 + Math.cos(seaAngle * 2) * 1.4,
      );
      this.caravel.root.rotation.y = Math.atan2(Math.cos(seaAngle) * 21.0, -Math.sin(seaAngle * 2) * 2.8);
      this.caravel.gangplank.visible = false;
    }

    // === 2. 3D WIND SKY-BARGE PHYSICAL MOORING AT SKY-MAST ===
    if (air && this.mast) {
      const moorX = REALM_STATIONS['sky-mast'].x + 1.85;
      const moorY = this.mast.topY + 0.12;
      const moorZ = REALM_STATIONS['sky-mast'].z - 0.1;
      this.mast.beacon.visible = air.canBoardNow;
      this.skyBarge.gangplank.visible = air.canBoardNow;

      if (air.canBoardNow) {
        const hover = reduced ? 0 : Math.sin(t * 1.1) * 0.08;
        this.skyBarge.root.position.set(moorX, moorY + hover, moorZ);
        this.skyBarge.root.rotation.set(0, 0, reduced ? 0 : Math.sin(t * 0.8) * 0.02);
        if (!reduced) {
          for (const rotor of this.skyBarge.rotors) rotor.rotation.x += dt * 2.1;
        }
      } else {
        const arriveT = air.waitSeconds < 11 ? 1 - air.waitSeconds / 11 : 0;
        const phase = reduced ? 0.28 : (transit?.clock ?? t);
        const airAngle = ((phase % 72) / 72) * Math.PI * 2;
        const cruiseX = Math.cos(airAngle) * 27.0;
        const cruiseZ = -21.5 + Math.sin(airAngle) * 6.8;
        const cruiseY = 13.6 + (reduced ? 0 : Math.sin(t * 0.85) * 0.42);
        const blend = arriveT * arriveT * (3 - 2 * arriveT);
        const ax = T.MathUtils.lerp(cruiseX, moorX, blend);
        const ay = T.MathUtils.lerp(cruiseY, moorY, blend);
        const az = T.MathUtils.lerp(cruiseZ, moorZ, blend);
        this.skyBarge.root.position.set(ax, ay, az);
        const cruiseYaw = Math.atan2(-Math.sin(airAngle) * 27.0, Math.cos(airAngle) * 6.8);
        this.skyBarge.root.rotation.y = T.MathUtils.lerp(cruiseYaw, 0, blend);
        this.skyBarge.root.rotation.z = reduced ? 0 : Math.sin(t * 0.7) * 0.04 * (1 - blend);
        if (!reduced) {
          for (const rotor of this.skyBarge.rotors) rotor.rotation.x += dt * 7.4;
        }
      }
    } else {
      if (this.mast) this.mast.beacon.visible = false;
      this.skyBarge.gangplank.visible = false;
      const phase = reduced ? 0.28 : (transit?.clock ?? t);
      const airAngle = ((phase % 72) / 72) * Math.PI * 2;
      this.skyBarge.root.position.set(
        Math.cos(airAngle) * 28.0,
        13.4 + (reduced ? 0 : Math.sin(t * 0.85) * 0.42),
        -22.5 + Math.sin(airAngle) * 7.2,
      );
      this.skyBarge.root.rotation.y = Math.atan2(-Math.sin(airAngle) * 28.0, Math.cos(airAngle) * 7.2);
      if (!reduced) {
        for (const rotor of this.skyBarge.rotors) rotor.rotation.x += dt * 7.4;
      }
    }
  }
}
