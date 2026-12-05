import * as T from 'three';
import { environment } from './art.js';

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

export class WorldView {
  constructor(scene, core, models, terrain) {
    this.scene = scene;
    this.core = core;
    this.models = models;
    this.terrain = terrain;
    this.entries = new Map();
    this.moving = new Set();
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
      color: '#b7d8c7',
      transparent: true,
      opacity: 0.28,
      depthWrite: false,
    });
    this.planBorderMaterial = new T.LineBasicMaterial({
      color: '#b7d8c7',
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
    return Array.from(this.entries.values(), (entry) => entry.proxy);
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

  add(data, isNode) {
    const group = new T.Group();
    group.position.copy(this.worldPosition(data.x, data.z));
    if (isNode) group.rotation.y = data.id * 2.39996;
    else group.rotation.y = (data.rotation * Math.PI) / 3;
    const model = this.models.make(data.slot, { tracked: !data.project });
    const stump = isNode && data.slot === 'pine' ? this.models.make('stump') : null;
    group.add(model);
    if (stump) group.add(stump);
    if (!isNode) this.fitStructure(model);
    const border = data.project ? this.showProjectPlan(model, data) : null;
    const proxy = new T.Mesh(this.proxyGeometry, this.proxyMaterial);
    proxy.userData[isNode ? 'nodeId' : 'placementId'] = data.id;
    proxy.userData.worldX = data.x;
    proxy.userData.worldZ = data.z;
    proxy.visible = false;
    this.scene.add(group, proxy);
    const entry = { group, model, stump, border, proxy, data, cut: 0, target: 0 };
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

  update(entry, immediate) {
    const { group, model, stump, proxy, data } = entry;
    if (data.remaining !== undefined) {
      entry.target = 1 - data.remaining / data.capacity;
      if (immediate) entry.cut = entry.target;
      else if (entry.cut !== entry.target) this.moving.add(entry);
      this.drawNode(entry);
    }
    const bounds = new T.Box3().setFromObject(stump && data.remaining === 0 ? stump : model);
    const size = bounds.getSize(new T.Vector3());
    proxy.position.copy(group.position);
    proxy.position.y += Math.max(0.32, Math.min(0.88, size.y * 0.5));
    proxy.scale.set(
      Math.max(0.78, Math.min(1.34, size.x)),
      Math.max(0.68, Math.min(1.76, size.y)),
      Math.max(0.78, Math.min(1.34, size.z)),
    );
    // A new object can be picked immediately before the next render traversal.
    proxy.updateMatrixWorld();
  }

  drawNode({ model, stump, data, cut }) {
    const scale = scaleBySlot[data.slot] ?? 1;
    if (stump) {
      const appear = 1 - Math.max(0, (cut - 0.69) / 0.31);
      // Let a felled fir fold into its stump without swinging its crown across another tile.
      stump.visible = appear < 0.07;
      model.visible = appear > 0.042;
      const width = scale * (0.54 + 0.46 * appear);
      model.scale.set(width, scale * appear, width);
      model.rotation.z = -(1 - appear) * 0.17;
      model.position.y = -(1 - appear) * 0.16;
      return;
    }
    const left = 1 - cut * (data.slot === 'stone' || data.slot === 'copper' ? 0.37 : 0.65);
    model.scale.set(scale, scale * left, scale);
    model.position.y = -cut * 0.035;
  }

  sync(snapshot) {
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
          this.remove(id, previous);
        }
        if (!this.entries.has(id)) {
          this.entries.set(id, this.add(data, kind === 'node'));
        } else {
          const changed = previous.data.remaining !== data.remaining;
          previous.data = data;
          if (changed) this.update(previous, false);
        }
      }
    }
    for (const [id, entry] of this.entries) {
      if (!keep.has(id)) this.remove(id, entry);
    }
  }

  remove(id, entry) {
    this.moving.delete(entry);
    this.scene.remove(entry.group, entry.proxy);
    if (entry.border) {
      this.scene.remove(entry.border);
      entry.border.geometry.dispose();
    }
    this.models.forget(entry.model);
    if (entry.stump) this.models.forget(entry.stump);
    this.entries.delete(id);
  }

  frame(dt) {
    for (const entry of this.moving) {
      entry.cut += (entry.target - entry.cut) * (1 - Math.exp(-9 * dt));
      if (Math.abs(entry.cut - entry.target) < 0.008) {
        entry.cut = entry.target;
        this.moving.delete(entry);
      }
      this.drawNode(entry);
    }
  }

  clearPreview() {
    this.edge.visible = this.fill.visible = false;
    if (this.activeGhost) this.activeGhost.visible = false;
    this.activeGhost = null;
  }

  show(tile, placement) {
    this.clearPreview();
    if (!tile) return;
    const color = !placement ? environment.gold : placement.ok ? '#b9d7a0' : environment.danger;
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
