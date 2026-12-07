import * as T from 'three';
import { environment, pigment } from './art.js';
import { box, part } from './models.js';
import { ResourceImpactEffects, rootPullDuration, treeFallDuration, treeImpactTime } from './woodcut-effects.js';

const tileStride = 12;
const tau = 2 * Math.PI;
const corners = Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI / 2 + (i * tau) / 6;
  return [Math.cos(a), Math.sin(a)];
});
const key = (q, r) => q + ',' + r;

export function hexTerrain(tileData, material, colorAt, radius) {
  const data = Float64Array.from(tileData);
  const tiles = new Map(),
    areas = new Map();
  const count = data.length / tileStride;
  const points = new Float32Array(count * 7 * 3);
  const colors = new Float32Array(points.length);
  const edge = new Float32Array(count * 7);
  const show = new Float32Array(count * 7);
  const index = new Uint32Array(count * 18);
  for (let i = 0, vertex = 0; i < data.length; i += tileStride, vertex += 7) {
    const [q, r, x, z, y, kind] = data.subarray(i, i + 6);
    const tile = { q, r, x, z, y, kind, heights: data.subarray(i + 6, i + 12) };
    tiles.set(key(q, r), tile);
    const variation = Math.sin(83.17 * q + 27.19 * r) * 0.037;
    const fade =
      kind === 3 ? 0 : Math.max(0, Math.min(1, (27 - Math.abs(x)) / 6, (20 - Math.abs(z)) / 5));
    const areaKey = key(Math.floor(x / 7), Math.floor(z / 7));
    let area = areas.get(areaKey);
    if (!area) {
      area = { points: [], indices: [], tiles: [] };
      areas.set(areaKey, area);
    }
    area.tiles.push(tile);
    const localVertex = area.points.length / 3;
    const write = (j, px, py, pz) => {
      const v = vertex + j;
      points.set([px, py, pz], v * 3);
      area.points.push(px, py, pz);
      const tint = colorAt(px, pz).multiplyScalar(1 + variation + (j === 0 ? 0.012 : 0));
      colors.set([tint.r, tint.g, tint.b], v * 3);
      edge[v] = j === 0 ? 1 : 0;
      show[v] = fade;
    };
    write(0, x, y, z);
    const faceOffset = (i / tileStride) * 18;
    for (let j = 0; j < 6; j++) {
      const [dx, dz] = corners[j];
      write(j + 1, x + radius * dx, tile.heights[j], z + radius * dz);
      const next = ((j + 1) % 6) + 1;
      index.set([vertex, vertex + next, vertex + j + 1], faceOffset + j * 3);
      area.indices.push(localVertex, localVertex + next, localVertex + j + 1);
    }
  }
  const land = new T.BufferGeometry();
  land.setAttribute('position', new T.BufferAttribute(points, 3));
  land.setAttribute('color', new T.BufferAttribute(colors, 3));
  land.setAttribute('hexEdge', new T.BufferAttribute(edge, 1));
  land.setAttribute('hexShow', new T.BufferAttribute(show, 1));
  land.setIndex(new T.BufferAttribute(index, 1));
  land.computeVertexNormals();
  const mesh = new T.Mesh(land, material);
  mesh.receiveShadow = true;

  // Keep the landscape in one draw call, and use bounded sections for pointer rays.
  const pickers = Array.from(areas.values(), (area) => {
    const geometry = new T.BufferGeometry();
    geometry.setAttribute('position', new T.Float32BufferAttribute(area.points, 3));
    geometry.setIndex(area.indices);
    geometry.computeBoundingBox();
    geometry.computeBoundingSphere();
    const picker = new T.Mesh(geometry, material);
    picker.userData.tiles = area.tiles;
    return picker;
  });
  return { mesh, tiles, pickers, radius };
}

const scaleBySlot = { pine: 0.65, stone: 0.83, copper: 0.85, rush: 0.74, timber: 0.82, nettle: 1 };
const isHarvestPlant = ({ slot }) => slot === 'rush' || slot === 'nettle';
const treeStage = (data) => data.stage ?? (data.remaining > 0 ? 'standing' : 'stump');
const hitForSlot = { stone: 'stone', copper: 'ore', timber: 'split', rush: 'reeds', nettle: 'herbs' };
const contactDuration = 0.30;
const completionDuration = 0.24;

export class WorldView {
  constructor(scene, core, models, terrain, scenery) {
    this.scene = scene;
    this.core = core;
    this.models = models;
    this.terrain = terrain;
    this.entries = new Map();
    this.moving = new Set();
    this.completedPlans = new Map();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.impacts = new ResourceImpactEffects(scene, core);
    this.scenery = scenery;
    this.emberPose = new T.Object3D();
    this.emberColor = new T.Color();
    this.embers = new T.InstancedMesh(
      new T.OctahedronGeometry(1),
      new T.MeshBasicMaterial({ toneMapped: false, depthWrite: false }),
      24,
    );
    this.embers.instanceMatrix.setUsage(T.DynamicDrawUsage);
    this.embers.frustumCulled = false;
    this.embers.count = 0;
    this.embers.visible = false;
    scene.add(this.embers);
    this.rootBedMaterial = new T.MeshLambertMaterial({
      color: pigment('WoodDark'), transparent: true, opacity: 0.26, depthWrite: false,
      polygonOffset: true, polygonOffsetFactor: -1,
    });
    this.ghosts = new Map();
    this.proxyGeometry = new T.BoxGeometry();
    this.proxyMaterial = new T.MeshBasicMaterial();
    this.ghostMaterial = new T.MeshBasicMaterial({
      color: environment.paper,
      transparent: true,
      opacity: 0.45,
      depthWrite: false,
    });
    this.planMaterial = new T.MeshBasicMaterial({
      color: pigment('Foam'),
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.projectGeometry = {
      stake: new T.BoxGeometry(.052, .34, .052),
      timber: new T.BoxGeometry(.32, .066, .085),
      stone: new T.DodecahedronGeometry(.087),
      rope: new T.TorusGeometry(.072, .016, 5, 12),
      sleeper: new T.BoxGeometry(.47, .052, .102),
    };
    this.projectMaterials = Object.fromEntries(
      Object.entries({ stake: 'WoodLight', timber: 'Wood', stone: 'Stone', rope: 'WoodLight', sleeper: 'WoodDark' })
        .map(([part, color]) => [part, new T.MeshLambertMaterial({ color: pigment(color) })]),
    );
    this.planBorderMaterial = new T.LineBasicMaterial({
      color: pigment('Foam'),
      transparent: true,
      opacity: 0.85,
      depthWrite: false,
    });
    this.edgeMaterial = new T.LineBasicMaterial({
      color: environment.gold,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
    });
    this.fillMaterial = new T.MeshBasicMaterial({
      color: environment.gold,
      transparent: true,
      opacity: 0.15,
      depthWrite: false,
    });
    const fill = new T.BufferGeometry();
    fill.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(21), 3));
    fill.setIndex(corners.flatMap((_, i) => [0, ((i + 1) % 6) + 1, i + 1]));
    const edge = new T.BufferGeometry();
    edge.setAttribute('position', new T.Float32BufferAttribute(new Float32Array(18), 3));
    this.fill = new T.Mesh(fill, this.fillMaterial);
    this.edge = new T.LineLoop(edge, this.edgeMaterial);
    for (const overlay of [this.fill, this.edge]) {
      overlay.frustumCulled = false;
      overlay.renderOrder = 2;
      scene.add(overlay);
    }
    this.clearPreview();
  }

  tile(q, r) {
    return this.terrain.tiles.get(key(q, r));
  }

  groundHit(ray) {
    const hit = ray.intersectObjects(this.terrain.pickers, false)[0];
    if (!hit) return null;
    return {
      point: hit.point,
      tile: hit.object.userData.tiles[Math.floor(hit.faceIndex / 6)],
      distance: hit.distance,
    };
  }

  get pickers() {
    return Array.from(this.entries.values())
      .filter((entry) => entry.data.stage !== 'cleared')
      .map((entry) => entry.proxy);
  }

  worldPosition(x, z) {
    return new T.Vector3(x, this.core.Height(x, z), z);
  }

  fitStructure(object) {
    const size = new T.Box3().setFromObject(object).getSize(new T.Vector3());
    // A diagonal fit keeps all six rotations clear of objects on adjacent hexes.
    const scale = Math.min(1, 0.89 / Math.hypot(size.x, size.z));
    object.scale.set(scale, 1, scale);
  }

  rootBedAt(x, z) {
    const geometry = new T.CircleGeometry(0.43, 9);
    geometry.rotateX(-Math.PI / 2);
    const positions = geometry.attributes.position;
    const base = this.core.Height(x, z);
    for (let i = 0; i < positions.count; i++) {
      const scale = 0.87 + 0.13 * Math.sin(i * 8.7);
      const dx = positions.getX(i) * scale, dz = positions.getZ(i) * scale;
      positions.setXYZ(i, dx, this.core.Height(x + dx, z + dz) - base + 0.014, dz);
    }
    geometry.computeVertexNormals();
    geometry.computeBoundingBox();
    const patch = new T.Mesh(geometry, this.rootBedMaterial);
    patch.position.set(x, base, z);
    this.scene.add(patch);
    return patch;
  }

  add(data, isNode) {
    const group = new T.Group();
    group.position.copy(this.worldPosition(data.x, data.z));
    if (isNode) group.rotation.y = data.id * 2.39996;
    else group.rotation.y = (data.rotation * Math.PI) / 3;
    const model = this.models.make(data.slot, { tracked: !data.project });
    const stump = isNode && data.slot === 'pine' ? this.models.make('stump') : null;
    const rootBed = stump ? this.rootBedAt(data.x, data.z) : null;
    const stumpBase = rootBed ? Math.max(-0.11, Math.min(0, rootBed.geometry.boundingBox.min.y) * 0.64) : 0;
    group.add(model);
    if (stump) group.add(stump);
    if (!isNode) this.fitStructure(model);
    const border = data.project ? this.showProjectPlan(model, data) : null;
    const worksite = data.project ? this.makeWorksite(data, group.position.y, group.rotation.y) : null;
    if (worksite) group.add(worksite.group);
    const proxy = new T.Mesh(this.proxyGeometry, this.proxyMaterial);
    proxy.userData[isNode ? 'nodeId' : 'placementId'] = data.id;
    proxy.userData.worldX = data.x;
    proxy.userData.worldZ = data.z;
    proxy.visible = false;
    this.scene.add(group, proxy);
    const entry = { group, model, stump, stumpBase, rootBed, border, worksite, proxy, data, cut: 0, target: 0, contact: 0, motion: null };
    this.update(entry, true);
    return entry;
  }

  showProjectPlan(model, data) {
    model.traverse((mesh) => {
      if (!mesh.isMesh) return;
      mesh.material = this.planMaterial;
      mesh.castShadow = mesh.receiveShadow = false;
      mesh.renderOrder = 3;
    });
    const radius = this.terrain.radius * 0.87;
    const geometry = new T.BufferGeometry().setFromPoints(corners.map(([dx, dz]) => {
      const x = data.x + dx * radius;
      const z = data.z + dz * radius;
      return new T.Vector3(x, this.core.Height(x, z) + 0.045, z);
    }));
    const border = new T.LineLoop(geometry, this.planBorderMaterial);
    border.renderOrder = 2;
    this.scene.add(border);
    return border;
  }

  makeWorksite(data, groundY, yaw) {
    const group = new T.Group();
    const part = (kind, x, z, lift, angle = 0) => {
      const cos = Math.cos(yaw), sin = Math.sin(yaw);
      const ground = this.core.Height(data.x + x * cos + z * sin, data.z - x * sin + z * cos);
      const mesh = new T.Mesh(this.projectGeometry[kind], this.projectMaterials[kind]);
      mesh.position.set(x, ground - groundY + lift, z);
      mesh.rotation.y = angle;
      group.add(mesh);
      return mesh;
    };
    part('stake', -.52, .29, .11, -.14);
    part('stake', .52, -.29, .11, .27);
    const stock = {
      wood: Array.from({ length: 4 }, (_, i) => part('timber', -.38, .10 - (i % 2) * .10,
        .034 + Math.floor(i / 2) * .067, i % 2 ? .12 : -.09)),
      stone: Array.from({ length: 3 }, (_, i) => part('stone', .34 + (i % 2) * .14,
        .24 - Math.floor(i / 2) * .13, .053, .38 * i)),
      rope: [part('rope', -.33, .27, .021)],
    };
    stock.rope[0].rotation.x = -Math.PI / 2;
    const sleepers = Array.from({ length: data.workRequired - 1 }, (_, i) =>
      part('sleeper', 0, -.21 + .42 * i / data.workRequired, .027));
    const worksite = { group, stock, sleepers };
    this.updateWorksite(worksite, data);
    return worksite;
  }

  updateWorksite({ stock, sleepers }, data) {
    for (const [id, props] of Object.entries(stock)) {
      const count = data.delivered.find(item => item.id === id)?.count ?? 0;
      props.forEach((prop, index) => { prop.visible = index < count; });
    }
    sleepers.forEach((prop, index) => { prop.visible = index < data.workDone; });
  }

  update(entry, immediate, previous) {
    const { group, model, stump, proxy, data } = entry;
    if (stump) {
      if (!immediate && !this.reduced.matches) this.startTreeMotion(entry, previous);
      else entry.motion = null;
      model.scale.setScalar(scaleBySlot.pine);
    } else if (data.remaining !== undefined) {
      entry.target = 1 - data.remaining / data.capacity;
      if (immediate || this.reduced.matches) {
        entry.cut = entry.target;
        entry.contact = 0;
      } else {
        const hit = hitForSlot[data.slot];
        if (hit && data.remaining < previous.remaining) {
          entry.contact = contactDuration;
          this.impacts.burst(hit, data.x, data.z);
        }
        if (entry.cut !== entry.target || entry.contact > 0) this.moving.add(entry);
      }
      this.drawNode(entry);
    }
    const anchor = stump && treeStage(data) !== 'standing' ? stump : model;
    const bounds = new T.Box3().setFromObject(anchor);
    const size = bounds.getSize(new T.Vector3());
    proxy.position.copy(group.position);
    proxy.position.y += Math.max(0.32, Math.min(0.88, size.y * 0.5));
    proxy.scale.set(
      Math.max(0.78, Math.min(1.34, size.x)),
      Math.max(0.68, Math.min(1.76, size.y)),
      Math.max(0.78, Math.min(1.34, size.z)),
    );
    // Leave the ground beside a slim, rotated fence available for click-to-walk.
    if (data.slot === 'fence') {
      proxy.rotation.y = group.rotation.y;
      proxy.scale.set(.94, proxy.scale.y, .22);
    }
    // A new object can be picked immediately before the next render traversal.
    proxy.updateMatrixWorld();
    if (stump) this.drawTree(entry);
  }

  fallDirection({ data, group }) {
    const { x, z } = data;
    const fixed = this.scenery.map(({ x, z, clearance }) => [x, z, clearance]);
    const neighbors = Array.from(this.entries.values())
      .filter(({ data: other }) => other !== data && other.stage !== 'cleared')
      .map(({ data: other }) => [other.x, other.z, other.slot === 'pine' ? 0.92 : 0.55]);
    const obstacles = fixed.concat(neighbors);
    let best = group.rotation.y, clearance = -Infinity;
    for (let i = 0; i < 8; i++) {
      const heading = group.rotation.y + i * tau / 8;
      let room = 2.25;
      for (const distance of [1.0, 2.15, 3.35]) {
        const px = x + distance * Math.cos(heading), pz = z - distance * Math.sin(heading);
        room += Math.min(0, this.core.Bank(px, pz) - 0.72);
        for (const [ox, oz, radius] of obstacles)
          room = Math.min(room, Math.hypot(px - ox, pz - oz) - radius);
      }
      if (room > clearance) {
        best = heading;
        clearance = room;
      }
    }
    return { heading: best, reach: T.MathUtils.clamp(0.78 + clearance * 0.18, 0.58, 1) };
  }

  startTreeMotion(entry, previous) {
    const { data, group } = entry;
    const from = treeStage(previous), to = treeStage(data);
    if (from === 'standing' && data.remaining < previous.remaining)
      this.impacts.burst('chop', data.x, data.z);
    if (from === 'standing' && to === 'stump') {
      const { heading, reach } = this.fallDirection(entry);
      const local = heading - group.rotation.y;
      entry.motion = { kind: 'fall', elapsed: 0, heading, reach, axis: new T.Vector3(-Math.sin(local), 0, -Math.cos(local)) };
    } else if (from === 'stump' && to === 'cleared') {
      entry.motion = { kind: 'pull', elapsed: 0 };
      this.impacts.burst('pull', data.x, data.z);
    } else if (from === to && to === 'standing' && data.remaining < previous.remaining) {
      entry.motion = { kind: 'chop', elapsed: 0 };
    } else if (from !== 'standing' && to === 'standing') {
      entry.motion = { kind: 'grow', elapsed: 0 };
    } else {
      entry.motion = null;
    }
    if (entry.motion) this.moving.add(entry);
  }

  drawTree({ model, stump, stumpBase, rootBed, data, motion }) {
    const stage = treeStage(data);
    const falling = motion?.kind === 'fall', pulling = motion?.kind === 'pull';
    model.visible = stage === 'standing' || falling;
    stump.visible = stage === 'stump' || pulling;
    rootBed.visible = stage === 'cleared' && (!pulling || motion.elapsed >= 0.27);
    model.scale.setScalar(scaleBySlot.pine);
    model.position.y = 0;
    model.quaternion.identity();
    stump.scale.setScalar(1);
    stump.position.y = stumpBase;
    stump.rotation.z = 0;
    if (falling) {
      const progress = T.MathUtils.clamp(motion.elapsed / treeImpactTime, 0, 1);
      const settle = T.MathUtils.smoothstep(motion.elapsed, treeImpactTime, treeFallDuration);
      const rise = 0.042 * Math.sin(progress * Math.PI * 3) * (1 - progress);
      model.quaternion.setFromAxisAngle(motion.axis, rise + Math.pow(progress, 2.1) * (1.42 + 0.08 * settle));
      model.scale.y *= (1 - progress * (1 - motion.reach)) * (1 - settle);
      model.scale.x *= 1 - settle;
      model.scale.z *= 1 - settle;
      model.position.y = -0.08 * settle;
    } else if (pulling) {
      const progress = motion.elapsed / rootPullDuration;
      const free = T.MathUtils.smoothstep(progress, 0.16, 0.71);
      stump.position.y = stumpBase + 0.28 * free;
      stump.rotation.z = 0.14 * Math.sin(11 * progress) * (1 - free) - 0.47 * free;
      stump.scale.setScalar(1 - T.MathUtils.smoothstep(progress, 0.66, 1));
    } else if (motion?.kind === 'chop') {
      model.rotation.z = Math.sin(motion.elapsed * 22) * 0.045 * Math.exp(-motion.elapsed * 9);
    } else if (motion?.kind === 'grow') {
      model.scale.multiplyScalar(0.16 + 0.84 * T.MathUtils.smoothstep(motion.elapsed, 0, 0.72));
    }
  }

  drawNode({ model, data, cut, contact }) {
    const scale = scaleBySlot[data.slot] ?? 1;
    const mineral = data.slot === 'stone' || data.slot === 'copper';
    const plant = isHarvestPlant(data);
    const left = 1 - cut * (plant ? .90 : mineral ? .37 : .65);
    const spread = plant ? 1 - cut * .23 : 1;
    model.scale.set(scale * spread, scale * left, scale * spread);
    model.position.y = plant ? 0 : -cut * .035;
    const impulse = contact / contactDuration;
    model.rotation.z = Math.sin(12 * (1 - impulse)) * impulse ** 2 * (mineral ? 0.045 : 0.14);
  }

  sync(snapshot, immediate = false) {
    if (immediate) {
      this.moving.clear();
      for (const id of this.completedPlans.keys()) this.clearCompletion(id);
      this.impacts.frame(0, true);
    }
    const keep = new Set();
    for (const [kind, list] of [
      ['node', snapshot.nodes],
      ['placement', snapshot.placements],
    ]) {
      for (const data of list) {
        const id = kind + ':' + data.id;
        keep.add(id);
        const previous = this.entries.get(id);
        if (
          previous &&
          (previous.data.slot !== data.slot ||
            previous.data.project !== data.project ||
            previous.data.x !== data.x ||
            previous.data.z !== data.z ||
            previous.data.rotation !== data.rotation)
        ) {
          this.remove(id, previous, !immediate && !this.reduced.matches &&
            previous.data.project && !data.project && previous.data.slot === data.slot &&
            previous.data.x === data.x && previous.data.z === data.z && previous.data.rotation === data.rotation);
        }
        if (!this.entries.has(id)) {
          this.entries.set(id, this.add(data, kind === 'node'));
        } else {
          const old = previous.data;
          const changed = old.remaining !== data.remaining || old.stage !== data.stage;
          previous.data = data;
          if (changed || immediate) this.update(previous, immediate, old);
          if (previous.worksite) this.updateWorksite(previous.worksite, data);
        }
      }
    }
    for (const [id, entry] of this.entries) {
      if (!keep.has(id)) this.remove(id, entry);
    }
  }

  clearCompletion(id) {
    const completion = this.completedPlans.get(id);
    if (!completion) return;
    const { border } = completion;
    this.scene.remove(border);
    border.material.dispose();
    border.geometry.dispose();
    this.completedPlans.delete(id);
  }

  remove(id, entry, finishPlan = false) {
    this.clearCompletion(id);
    this.moving.delete(entry);
    this.scene.remove(entry.group, entry.proxy);
    if (entry.border) {
      if (finishPlan) {
        entry.border.material = this.planBorderMaterial.clone();
        this.completedPlans.set(id, { border: entry.border, age: 0 });
      } else {
        this.scene.remove(entry.border);
        entry.border.geometry.dispose();
      }
    }
    if (entry.rootBed) {
      this.scene.remove(entry.rootBed);
      entry.rootBed.geometry.dispose();
    }
    this.models.forget(entry.model);
    if (entry.stump) this.models.forget(entry.stump);
    this.entries.delete(id);
  }

  frame(dt) {
    for (const [id, completion] of this.completedPlans) {
      completion.age += dt;
      const phase = completion.age / completionDuration;
      if (phase >= 1 || this.reduced.matches) this.clearCompletion(id);
      else completion.border.material.opacity = this.planBorderMaterial.opacity * (1 - phase) ** 2;
    }
    for (const entry of this.moving) {
      if (entry.stump) {
        const motion = entry.motion;
        if (motion && !this.reduced.matches) {
          const before = motion.elapsed;
          motion.elapsed += dt;
          if (motion.kind === 'fall' && before < treeImpactTime && motion.elapsed >= treeImpactTime) {
            const distance = 2.9 * motion.reach;
            this.impacts.burst('fall', entry.data.x + Math.cos(motion.heading) * distance,
              entry.data.z - Math.sin(motion.heading) * distance);
          }
          const duration = { fall: treeFallDuration, pull: rootPullDuration, chop: 0.31, grow: 0.72 }[motion.kind];
          if (motion.elapsed >= duration) entry.motion = null;
        } else entry.motion = null;
        if (!entry.motion) this.moving.delete(entry);
        this.drawTree(entry);
        continue;
      }
      const reduced = this.reduced.matches;
      entry.contact = reduced ? 0 : Math.max(0, entry.contact - dt);
      const growing = isHarvestPlant(entry.data) && entry.target < entry.cut;
      entry.cut += (entry.target - entry.cut) * (1 - Math.exp(-(growing ? 2.8 : 9) * dt));
      if (reduced || Math.abs(entry.cut - entry.target) < 0.008) entry.cut = entry.target;
      if (entry.contact === 0 && entry.cut === entry.target) {
        this.moving.delete(entry);
      }
      this.drawNode(entry);
    }
    this.impacts.frame(dt, this.reduced.matches);
  }

  updateEmbers(time, traveler, darkness) {
    const mesh = this.embers;
    mesh.count = 0;
    mesh.visible = false;
    if (this.reduced.matches) return;
    const pose = this.emberPose;
    for (const { data, group } of this.entries.values()) {
      if (data.project || data.slot !== 'campfire' || group.position.distanceToSquared(traveler) > 169) continue;
      for (let i = 0; i < 6 && mesh.count < 24; i++) {
        const clock = time * (.36 + .035 * i) + data.id * .47 + i * .631;
        const age = clock % 1;
        const angle = i * 2.4 + Math.floor(clock) * 1.32;
        const spread = .085 + age * .27;
        const x = group.position.x + Math.cos(angle) * spread + age * age * .15;
        const z = group.position.z + Math.sin(angle) * spread;
        pose.position.set(x, group.position.y + .31 + age * (.57 + .07 * i), z);
        pose.scale.setScalar((.014 + .011 * darkness) * Math.sin(Math.PI * age));
        pose.rotation.set(0, angle, age * 5);
        pose.updateMatrix();
        mesh.setMatrixAt(mesh.count, pose.matrix);
        mesh.setColorAt(mesh.count++, this.emberColor.setHex(i % 3 === 0 ? 0xffca78 : 0xe98953)
          .multiplyScalar(1 - age * .32));
      }
      if (mesh.count === 24) break;
    }
    if (mesh.count > 0) {
      mesh.visible = true;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.instanceColor.needsUpdate = true;
    }
  }

  updateCooking(id, progress, time) {
    const station = this.entries.get('placement:' + id);
    if (!station || station.data.project) {
      this.roastingSpit?.removeFromParent();
      return;
    }
    if (!this.roastingSpit) {
      const spit = this.roastingSpit = new T.Group();
      for (const x of [-.37, .37]) {
        box(spit, 'WoodDark', x, .28, 0, .052, .56, .063).rotation.z = x * .18;
      }
      const skewer = this.roastingSkewer = new T.Group();
      skewer.position.y = .56;
      const meat = new T.DodecahedronGeometry(1);
      box(skewer, 'IronDark', 0, 0, 0, .86, .026, .026);
      const roast = part(skewer, meat, 'Clay', 0, 0, 0, .185, .082, .094);
      roast.material = roast.material.clone();
      this.roast = roast;
      this.rawRoast = roast.material.color.clone();
      this.doneRoast = new T.Color(pigment('WoodDark'));
      part(skewer, meat, 'Ivory', -.18, .006, 0, .045, .025, .035);
      spit.add(skewer);
    }
    if (this.roastingSpit.parent !== station.group) station.group.add(this.roastingSpit);
    this.roast.material.color.copy(this.rawRoast);
    this.roast.material.color.lerp(this.doneRoast, Math.min(1, progress));
    this.roastingSkewer.rotation.x = this.reduced.matches ? 0 : time * 2.3;
  }

  clearPreview() {
    this.edge.visible = this.fill.visible = false;
    if (this.activeGhost) this.activeGhost.visible = false;
    this.activeGhost = null;
  }

  show(tile, placement) {
    this.clearPreview();
    if (!tile) return;
    const color = !placement ? environment.gold : placement.ok ? pigment('LeafBirch') : environment.danger;
    this.edgeMaterial.color.set(color);
    this.fillMaterial.color.set(color);
    this.fillMaterial.opacity = placement ? 0.25 : 0.14;
    const line = this.edge.geometry.attributes.position,
      fill = this.fill.geometry.attributes.position;
    const overlayHeight = (y) => Math.max(tile.kind === 3 ? 0.035 : -2, y + 0.028);
    fill.setXYZ(0, tile.x, overlayHeight(tile.y), tile.z);
    for (let i = 0; i < 6; i++) {
      const [dx, dz] = corners[i];
      const x = tile.x + dx * this.terrain.radius * 0.97;
      const z = tile.z + dz * this.terrain.radius * 0.97;
      const y = overlayHeight(tile.heights[i] * 0.97 + tile.y * 0.03);
      fill.setXYZ(i + 1, x, y, z);
      line.setXYZ(i, x, y, z);
    }
    line.needsUpdate = fill.needsUpdate = true;
    this.edge.visible = this.fill.visible = true;
    if (!placement?.slot) return;
    let ghost = this.ghosts.get(placement.slot);
    if (!ghost) {
      ghost = this.models.make(placement.slot, { tracked: false });
      ghost.traverse((o) => {
        if (!o.isMesh) return;
        o.material = this.ghostMaterial;
        o.castShadow = o.receiveShadow = false;
        o.renderOrder = 3;
      });
      this.fitStructure(ghost);
      this.scene.add(ghost);
      this.ghosts.set(placement.slot, ghost);
    }
    ghost.rotation.y = (placement.rotation * Math.PI) / 3;
    ghost.position.set(tile.x, overlayHeight(tile.y), tile.z);
    ghost.visible = true;
    this.ghostMaterial.color.set(color);
    this.activeGhost = ghost;
  }
}
