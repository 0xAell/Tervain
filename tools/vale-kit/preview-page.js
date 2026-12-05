// The page tools/vale-kit/preview.mjs opens: draws a contact sheet or a scene of kit models with a one-step cel shader
// and an ink outline, using each material's lit and shaded colours from the kit. At night the sun is gone: surfaces
// fall to a deep blue and the kit's glowing materials light what is near them, in the same hard step.
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { clone as cloneSkinned } from 'three/addons/utils/SkeletonUtils.js';

const SUN = new THREE.Vector3(-0.45, 0.82, 0.55).normalize();
const MAX_LIGHTS = 14;

// Both shaders skin a rigged model's vertices (three's own skinning chunks; they compile to nothing for a plain mesh).
const celVertex = `#include <common>
#include <skinning_pars_vertex>
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 objectNormal = normal;
  #include <skinbase_vertex>
  #include <skinnormal_vertex>
  vec3 transformed = position;
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed,1.0); vW = w.xyz; vN = normalize(mat3(modelMatrix) * objectNormal); vV = normalize(cameraPosition - w.xyz); gl_Position = projectionMatrix * viewMatrix * w; }`;
const celFragment = `uniform vec3 lit; uniform vec3 shade; uniform vec3 sun; uniform float glow; uniform float night;
uniform int lightCount; uniform vec4 lightPos[${MAX_LIGHTS}]; uniform vec3 lightCol[${MAX_LIGHTS}];
varying vec3 vN; varying vec3 vV; varying vec3 vW;
void main(){
  vec3 n = normalize(vN);
  float t = smoothstep(-0.02, 0.06, dot(n, sun));
  float rim = pow(1.0 - max(dot(n, normalize(vV)), 0.0), 3.0);
  vec3 day = mix(shade, lit, t) + rim * t * 0.12;
  vec3 glowLight = vec3(0.0);
  for (int i = 0; i < ${MAX_LIGHTS}; i++) {
    if (i >= lightCount) break;
    vec3 L = lightPos[i].xyz - vW; float dist = max(length(L), 0.001);
    float reach = dist / lightPos[i].w;
    glowLight += lightCol[i] * smoothstep(-0.05, 0.12, dot(n, L / dist)) / (1.0 + reach * reach * 3.0);
  }
  vec3 dark = shade * vec3(0.28, 0.34, 0.55) + vec3(0.012, 0.02, 0.045);
  vec3 lamp = min(glowLight, vec3(1.0));
  vec3 nightColour = mix(dark, lit * (0.3 + 0.55 * lamp), smoothstep(0.16, 0.3, max(lamp.r, max(lamp.g, lamp.b)))) + rim * vec3(0.18, 0.32, 0.55) * 0.3;
  vec3 c = mix(day, nightColour, night);
  c = mix(c, lit, glow * mix(1.0, 0.85, night) * (glow < 0.99 ? 0.6 : 1.0));
  gl_FragColor = vec4(c, 1.0); }`;
const inkVertex = `#include <common>
#include <skinning_pars_vertex>
attribute vec3 smoothNormal; uniform float width;
void main(){
  vec3 transformed = position + smoothNormal * width;
  #include <skinbase_vertex>
  #include <skinning_vertex>
  vec4 w = modelMatrix * vec4(transformed, 1.0); gl_Position = projectionMatrix * viewMatrix * w; }`;
const inkFragment = `uniform vec3 ink; void main(){ gl_FragColor = vec4(ink, 1.0); }`;

const toVec = (hex) => { const n = parseInt(hex.slice(1), 16); return new THREE.Vector3((n >> 16) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255); };

/** Uniforms one scene's materials share: whether it is night, and the glows that light it. */
function environment(night) {
  return {
    night: { value: night ? 1 : 0 },
    lightCount: { value: 0 },
    lightPos: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector4()) },
    lightCol: { value: Array.from({ length: MAX_LIGHTS }, () => new THREE.Vector3()) },
  };
}

/** Normals averaged over every vertex at one position, so the outline shell has no cracks at hard edges. */
function smoothNormals(geometry) {
  const p = geometry.attributes.position, n = geometry.attributes.normal, sums = new Map(), out = new Float32Array(p.count * 3);
  const key = (i) => `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`;
  for (let i = 0; i < p.count; i++) {
    const k = key(i), s = sums.get(k) ?? [0, 0, 0];
    s[0] += n.getX(i); s[1] += n.getY(i); s[2] += n.getZ(i); sums.set(k, s);
  }
  for (let i = 0; i < p.count; i++) {
    const s = sums.get(key(i)), l = Math.hypot(...s) || 1;
    out.set([s[0] / l, s[1] / l, s[2] / l], i * 3);
  }
  geometry.setAttribute('smoothNormal', new THREE.BufferAttribute(out, 3));
}

const loader = new GLTFLoader();
const cache = new Map();
async function load(file) {
  if (!cache.has(file)) cache.set(file, loader.loadAsync(file));
  const gltf = await cache.get(file), copy = cloneSkinned(gltf.scene);
  copy.userData.clips = gltf.animations;
  return copy;
}

/** Holds a rigged model at time `t` of one of its clips, and puts kit tools in its hand sockets. */
async function pose(model, how, inkWidth, env) {
  if (how?.clip) {
    const clip = model.userData.clips.find((c) => c.name === how.clip);
    if (!clip) throw new Error(`no clip ${how.clip}`);
    const mixer = new THREE.AnimationMixer(model), action = mixer.clipAction(clip);
    // Held at the end, not wrapped back to the start, when shown at its last moment.
    action.setLoop(THREE.LoopOnce);
    action.clampWhenFinished = true;
    action.play();
    mixer.setTime(how.t ?? 0);
  }
  for (const [socket, file] of Object.entries(how?.props ?? {})) {
    const tool = await load(file);
    dress(tool, inkWidth, env);
    model.getObjectByName(socket).add(tool);
  }
  model.updateMatrixWorld(true);
  model.traverse((o) => o.isSkinnedMesh && o.skeleton.update());
}

/** Replaces the file's materials with the cel shader and adds an ink shell around every mesh. */
function dress(object, inkWidth, env) {
  const meshes = [];
  object.traverse((o) => o.isMesh && meshes.push(o));
  for (const mesh of meshes) {
    const cel = mesh.material.userData.cel ?? { lit: '#ff00ff', shade: '#880088' }, glow = Number(mesh.material.userData.glow ?? 0);
    mesh.material = new THREE.ShaderMaterial({ vertexShader: celVertex, fragmentShader: celFragment, uniforms: { lit: { value: toVec(cel.lit) }, shade: { value: toVec(cel.shade) }, sun: { value: SUN }, glow: { value: glow }, ...env } });
    mesh.userData.glow = glow >= 1 ? cel.lit : null;
    if (!mesh.geometry.attributes.smoothNormal) smoothNormals(mesh.geometry);
    const ink = new THREE.ShaderMaterial({ vertexShader: inkVertex, fragmentShader: inkFragment, side: THREE.BackSide, uniforms: { width: { value: inkWidth }, ink: { value: toVec(env.night.value ? '#06080f' : '#2b2522') } } });
    const shell = mesh.isSkinnedMesh ? new THREE.SkinnedMesh(mesh.geometry, ink) : new THREE.Mesh(mesh.geometry, ink);
    if (mesh.isSkinnedMesh) {
      shell.bind(mesh.skeleton, mesh.bindMatrix);
      mesh.frustumCulled = shell.frustumCulled = false;
    }
    mesh.add(shell);
  }
  return object;
}

/** Point lights where the glowing materials are: their vertices gathered into cells, the fullest cells first. */
function gatherGlows(scene, env) {
  scene.updateMatrixWorld(true);
  const cells = new Map(), v = new THREE.Vector3();
  scene.traverse((o) => {
    if (!o.isMesh || !o.userData.glow) return;
    const p = o.geometry.attributes.position, colour = toVec(o.userData.glow);
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i).applyMatrix4(o.matrixWorld);
      const key = `${Math.floor(v.x / 0.9)},${Math.floor(v.y / 0.9)},${Math.floor(v.z / 0.9)}`;
      const cell = cells.get(key) ?? { sum: new THREE.Vector3(), count: 0, colour: new THREE.Vector3() };
      cell.sum.add(v); cell.count++; cell.colour.add(colour); cells.set(key, cell);
    }
  });
  const chosen = [];
  for (const cell of [...cells.values()].sort((a, b) => b.count - a.count)) {
    const at = cell.sum.clone().divideScalar(cell.count);
    if (chosen.some((c) => c.at.distanceTo(at) < 1.1)) continue;
    chosen.push({ at, colour: cell.colour.divideScalar(cell.count), weight: cell.count });
    if (chosen.length === MAX_LIGHTS) break;
  }
  chosen.forEach((c, i) => {
    env.lightPos.value[i].set(c.at.x, c.at.y, c.at.z, 0.9 + Math.min(1.8, Math.sqrt(c.weight) * 0.09));
    env.lightCol.value[i].copy(c.colour);
  });
  env.lightCount.value = chosen.length;
}

const HEX_OUTER = 0.75, HEX_INNER = 0.75 * 0.8660254;
const tileColour = { day: { hitbox: '#b9c98f', walkable: '#d3dcae', perimeter: '#e3e8cf' }, night: { hitbox: '#2b4253', walkable: '#223849', perimeter: '#1a2b39' } };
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
    const scene = new THREE.Scene(), env = environment(spec.night);
    const model = await load(cell.file);
    const box = new THREE.Box3().setFromObject(model), size = box.getSize(new THREE.Vector3());
    const ink = cell.pose ? 0.011 : Math.max(size.x, size.y, size.z) * (cell.tool ? 0.012 : 0.008);
    dress(model, ink, env);
    if (cell.pose) await pose(model, cell.pose, ink, env);
    if (cell.turn) model.rotation.y = (cell.turn * Math.PI) / 180;
    scene.add(model);
    const company = [];
    for (const other of cell.with ?? []) {
      const piece = await load(other.file);
      dress(piece, ink, env);
      piece.position.set(...other.at);
      scene.add(piece);
      company.push(piece);
    }
    if (cell.tool) model.rotation.set(0.45, 0, 0);
    else {
      for (const t of cell.footprint ?? []) scene.add(hexTile(t.q, t.r, tiles[t.type]));
      if (!cell.footprint?.length) scene.add(hexTile(0, 0, tiles.walkable));
      scene.add(shadow(cell.pose ? 0.5 : Math.max(size.x, size.z) * 0.6, spec.night));
    }
    if (spec.night) gatherGlows(scene, env);
    const camera = new THREE.PerspectiveCamera(28, 1, 0.01, 100);
    const toolView = new THREE.Vector3(1, 0.35, 0.3).normalize();
    const personView = new THREE.Vector3(0.5, 0.36, 1).normalize();
    const g = cell.pose ? 0.45 : 0.8, ground = cell.tool ? new THREE.Box3() : new THREE.Box3(new THREE.Vector3(-g, 0, -g), new THREE.Vector3(g, 0, g));
    const fit = new THREE.Box3().setFromObject(model, !!cell.pose);
    for (const piece of company) fit.union(new THREE.Box3().setFromObject(piece));
    // A close view of the head and shoulders.
    if (cell.focus === 'head') fit.min.y = fit.max.y - 0.34 * (fit.max.y - fit.min.y);
    else fit.union(ground);
    frame(camera, fit, 1, cell.tool ? toolView : cell.pose ? personView : undefined);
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
  const scene = new THREE.Scene(), env = environment(spec.night);
  scene.background = new THREE.Color(spec.night ? '#070c16' : '#cfe4ec');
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
    const ink = p.pose ? 0.011 : Math.min(0.03, Math.max(size.x, size.y, size.z) * 0.006);
    dress(model, ink, env);
    if (p.pose) await pose(model, p.pose, ink, env);
    model.position.set(p.at[0], p.at[1] ?? 0, p.at[2]);
    model.rotation.y = ((p.turn ?? 0) * Math.PI) / 180;
    if (p.scale) model.scale.setScalar(p.scale);
    scene.add(model);
    if (!p.noShadow) { const s = shadow(p.pose ? 0.45 : Math.max(size.x, size.z) * 0.62 * (p.scale ?? 1), spec.night); s.position.set(p.at[0], (p.at[1] ?? 0) + 0.004, p.at[2]); scene.add(s); }
  }
  if (spec.night) gatherGlows(scene, env);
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
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  THREE.ColorManagement.enabled = false;
  document.body.append(renderer.domElement);
  renderer.clear();
  if (spec.scene) await diorama(spec, renderer);
  else await sheet(spec, renderer);
  window.__done = true;
} catch (error) {
  window.__error = String(error?.stack ?? error);
}
