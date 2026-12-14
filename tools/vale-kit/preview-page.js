// Render the exported surfaces under the live crossing's daylight, or the grotto's own lamps.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { daylight, dressSurface, environment, pigment } from '../../v0.0.1190/src/art.js';

const loader = new GLTFLoader();
const cache = new Map();
async function load(file) {
  if (!cache.has(file)) cache.set(file, loader.loadAsync(file).then(({ scene }) => {
    scene.traverse((o) => { if (o.isMesh) dressSurface(o.material, file.includes('/village/')); });
    return scene;
  }));
  return (await cache.get(file)).clone(true);
}

function illuminate(scene, renderer, night) {
  if (!night) {
    daylight(scene, renderer);
    return;
  }
  scene.add(new THREE.HemisphereLight('#adc5d2', '#566c71', .78));
  const moon = new THREE.DirectionalLight('#c1d6de', .86);
  moon.position.set(-5, 9, 6);
  scene.add(moon);
  scene.updateMatrixWorld(true);
  const lamps = [];
  scene.traverse((o) => {
    if (!o.isMesh || !(o.material.userData.glow >= 1)) return;
    o.geometry.computeBoundingBox();
    const at = o.geometry.boundingBox.getCenter(new THREE.Vector3()).applyMatrix4(o.matrixWorld);
    if (lamps.some((p) => p.position.distanceToSquared(at) < 0.6) || lamps.length >= 12) return;
    const lamp = new THREE.PointLight(o.material.emissive, 3.6, 4, 2);
    lamp.position.copy(at);
    lamps.push(lamp);
  });
  scene.add(...lamps);
}

const HEX_OUTER = 0.75, HEX_INNER = 0.75 * 0.8660254;
const tileColour = { day: { hitbox: pigment('Moss'), walkable: pigment('Sand'), perimeter: '#c3ccbb' }, night: { hitbox: '#2b4253', walkable: '#223849', perimeter: '#1a2b39' } };
/** A hex tile whose top is at `y`, `depth` thick. */
function hexTile(q, r, colour, y = 0, inset = 0.035, depth = 0.05) {
  const g = new THREE.CylinderGeometry(HEX_OUTER - inset, HEX_OUTER - inset, depth, 6);
  const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: new THREE.Color(colour) }));
  mesh.position.set((2 * q + r) * HEX_INNER, y - depth / 2, 1.5 * r * HEX_OUTER);
  return mesh;
}

function shadow(radius, night) {
  const c = document.createElement('canvas'); c.width = c.height = 64;
  const x = c.getContext('2d'), grad = x.createRadialGradient(32, 32, 4, 32, 32, 32);
  grad.addColorStop(0, night ? 'rgba(0,0,8,0.45)' : 'rgba(40,40,60,0.35)'); grad.addColorStop(1, 'rgba(40,40,60,0)');
  x.fillStyle = grad; x.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(c);
  const m = new THREE.Mesh(new THREE.PlaneGeometry(radius * 2, radius * 2), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }));
  m.rotation.x = -Math.PI / 2; m.position.y = 0.004;
  return m;
}

function frame(camera, box, aspect = 1, dir = new THREE.Vector3(0.62, 0.62, 1).normalize()) {
  const sphere = box.getBoundingSphere(new THREE.Sphere());
  const fov = (camera.fov * Math.PI) / 180, dist = (sphere.radius / Math.sin(fov / 2)) * 1.04;
  camera.position.copy(sphere.center).addScaledVector(dir, dist);
  camera.near = dist / 50; camera.far = dist * 4; camera.aspect = aspect;
  camera.lookAt(sphere.center); camera.updateProjectionMatrix();
}

async function sheet(spec, renderer) {
  const rows = Math.ceil(spec.cells.length / spec.columns), labelH = 34, tiles = tileColour[spec.night ? 'night' : 'day'];
  for (const [i, cell] of spec.cells.entries()) {
    const col = i % spec.columns, row = Math.floor(i / spec.columns);
    const scene = new THREE.Scene();
    const model = await load(cell.file);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    scene.add(model);
    if (cell.tool) model.rotation.set(0.45, 0, 0);
    else {
      for (const t of cell.footprint ?? []) scene.add(hexTile(t.q, t.r, tiles[t.type]));
      if (!cell.footprint?.length) scene.add(hexTile(0, 0, tiles.walkable));
      scene.add(shadow(Math.max(size.x, size.z) * 0.6, spec.night));
    }
    illuminate(scene, renderer, spec.night);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
    const toolView = new THREE.Vector3(1, 0.35, 0.3).normalize();
    frame(camera, new THREE.Box3().setFromObject(model).union(cell.tool ? new THREE.Box3() : new THREE.Box3(new THREE.Vector3(-0.8, 0, -0.8), new THREE.Vector3(0.8, 0, 0.8))), 1, cell.tool ? toolView : undefined);
    const x = col * spec.cell, yTop = row * (spec.cell + labelH);
    renderer.setViewport(x, rows * (spec.cell + labelH) - yTop - spec.cell, spec.cell, spec.cell);
    renderer.setScissor(x, rows * (spec.cell + labelH) - yTop - spec.cell, spec.cell, spec.cell);
    renderer.render(scene, camera);
    const label = document.createElement('div');
    label.className = 'l'; label.style.left = `${x}px`; label.style.top = `${yTop + spec.cell - 4}px`;
    label.innerHTML = `${cell.title}<small>${cell.id}</small>`;
    document.body.append(label);
  }
}

async function diorama(spec, renderer) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(spec.night ? '#17252d' : environment.sky);
  for (const p of spec.scene) {
    if (p.ground) {
      for (const [q, r, colour, y = 0, depth = 0.05] of p.tiles) scene.add(hexTile(q, r, colour, y, 0.012, depth));
      continue;
    }
    if (p.water) {
      const w = new THREE.Mesh(new THREE.PlaneGeometry(p.water.size[0], p.water.size[1]), new THREE.MeshBasicMaterial({ color: new THREE.Color(p.water.colour), transparent: true, opacity: p.water.opacity, depthWrite: false }));
      w.rotation.x = -Math.PI / 2; w.position.set(...p.water.at); w.renderOrder = 2;
      scene.add(w);
      continue;
    }
    const model = await load(p.file);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    model.position.set(p.at[0], p.at[1] ?? 0, p.at[2]);
    model.rotation.y = ((p.turn ?? 0) * Math.PI) / 180;
    if (p.scale) model.scale.setScalar(p.scale);
    scene.add(model);
    if (!p.noShadow) { const s = shadow(Math.max(size.x, size.z) * 0.62 * (p.scale ?? 1), spec.night); s.position.set(p.at[0], (p.at[1] ?? 0) + 0.004, p.at[2]); scene.add(s); }
  }
  illuminate(scene, renderer, spec.night);
  const camera = new THREE.PerspectiveCamera(spec.view.fov ?? 30, spec.width / spec.height, 0.1, 400);
  camera.position.set(...spec.view.from); camera.lookAt(...spec.view.to); camera.updateProjectionMatrix();
  renderer.setViewport(0, 0, spec.width, spec.height);
  renderer.setScissor(0, 0, spec.width, spec.height);
  renderer.render(scene, camera);
}

try {
  const spec = await (await fetch('/__spec.json')).json();
  const width = spec.width ?? spec.columns * spec.cell, height = spec.height ?? Math.ceil(spec.cells.length / spec.columns) * (spec.cell + 34);
  if (spec.night) document.documentElement.classList.add('night');
  const renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(1);
  renderer.setSize(width, height);
  renderer.setScissorTest(true);
  renderer.setClearColor(spec.night ? '#0b1322' : '#e9eee3');
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.04;
  document.body.append(renderer.domElement);
  renderer.clear();
  if (spec.scene) await diorama(spec, renderer);
  else await sheet(spec, renderer);
  window.__done = true;
} catch (error) {
  window.__error = String(error?.stack ?? error);
}
