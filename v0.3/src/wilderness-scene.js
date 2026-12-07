import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { beam, box, lantern, Models, part, placeholder } from './models.js';
import { paintGeometry } from './art.js';
import { followCamera, leadCamera } from './camera-follow.js';
import { makeTargetMark } from './target-mark.js';
import { GreybankScenery, greybankRoad } from './wilderness-town-scene.js';
import { RoadStopScenery } from './wilderness-stops-scene.js';
import { OffshoreScenery } from './wilderness-offshore-scene.js';
import { makeWildernessVessel } from './wilderness-interior.js';

const size = 16;
const radius = .56;
const spacing = Math.sqrt(3) * radius;
const row = radius * 1.5;
const tau = Math.PI * 2;
const steps = [[0, 1], [1, 0], [1, -1], [0, -1], [-1, 0], [-1, 1]];
const corners = Array.from({ length: 6 }, (_, i) => {
  const angle = Math.PI / 2 - i * tau / 6;
  return [Math.cos(angle) * radius, Math.sin(angle) * radius];
});
const rim = corners.flatMap(([x, z], i) => {
  const [nextX, nextZ] = corners[(i + 1) % 6];
  return [[x, z], [(x + nextX) / 2, (z + nextZ) / 2]];
});
const sky = '#b9ced1';
const hue = ['#405e63', '#a6a17c', '#91a26b', '#668676', '#959888', '#8b9462', '#a6a06f', '#989277'];
const terrainColors = hue.map(color => new T.Color(color));
const roadColor = new T.Color("#b49e73");
const stopRoadColors = Object.fromEntries(Object.entries({
  quay: '#aa9880', market: '#ad9c70', kiln: '#a39b8a', reedgate: '#a39269', saltcross: '#c1baa9', beaconfall: '#b3aca1',
  gullrest: '#aa9b79', tidevault: '#a9a39a',
}).map(([key, color]) => [key, new T.Color(color)]));
const tint = new T.Color();
const key = (q, r) => q + ',' + r;
const hexX = (q, r) => (q + r * .5) * spacing;
const hexZ = r => r * row;
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const seedAt = (q, r) => {
  let hash = Math.imul(q, 0x6c50b47d) ^ Math.imul(r, 0xb82f1e52);
  hash = Math.imul(hash ^ (hash >>> 16), 0x7feb352d);
  hash = Math.imul(hash ^ (hash >>> 15), 0x846ca68b);
  return ((hash ^ (hash >>> 16)) >>> 0) / 4294967296;
};

function hexAt(x, z) {
  const r = z / row;
  const q = x / spacing - r * .5;
  const s = -q - r;
  let rx = Math.round(q), rz = Math.round(r);
  const ry = Math.round(s), dx = Math.abs(q - rx), dy = Math.abs(s - ry), dz = Math.abs(r - rz);
  if (dx > dy && dx > dz) rx = -ry - rz;
  else if (dz > dy) rz = -rx - ry;
  return { q: rx, r: rz };
}

function meadowMaterial() {
  const material = new T.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'attribute float cellEdge; varying float hexCenter; varying vec3 moorPoint;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nhexCenter=cellEdge; moorPoint=position;');
    shader.fragmentShader = 'varying float hexCenter; varying vec3 moorPoint;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float margin = max(fwidth(hexCenter), .018);
        float seam = 1. - smoothstep(0., margin * 1.4, hexCenter);
        float blade = sin(moorPoint.x*26. + sin(moorPoint.z*5.)*2.) * sin(moorPoint.z*19.);
        float fibre = 1. - smoothstep(.12, .62, fwidth(moorPoint.x*26.));
        float drift = sin(moorPoint.x*.71 + sin(moorPoint.z*.58)) * sin(moorPoint.z*1.19);
        diffuseColor.rgb *= 1. + .038*drift + .027*blade*fibre - .053*seam;`);
  };
  return material;
}

function lakeMaterial() {
  return new T.ShaderMaterial({
    uniforms: {
      elapsed: { value: 0 },
      deep: { value: new T.Color('#296471') },
      shallow: { value: new T.Color('#589d95') },
      shine: { value: new T.Color('#e0eee5') },
      sky: { value: new T.Color(sky) },
    },
    vertexShader: `
      attribute float bed;
      varying float depth;
      varying vec3 waterPoint;
      void main() {
        waterPoint = (modelMatrix * vec4(position, 1.)).xyz;
        depth = -bed;
        gl_Position = projectionMatrix * viewMatrix * vec4(waterPoint, 1.);
      }`,
    fragmentShader: `
      precision highp float;
      uniform float elapsed;
      uniform vec3 deep, shallow, shine, sky;
      varying float depth;
      varying vec3 waterPoint;
      void main() {
        if (depth < .008) discard;
        vec2 p = waterPoint.xz;
        float phase = sin(p.y*2.25 + p.x*1.56 - elapsed*1.52 + .43*sin(p.x*.86+elapsed*.45));
        float crossWave = sin(p.x*5.23 - p.y*2.77 + elapsed*1.7 + .85*sin(p.y*.83));
        float chop = sin(p.y*8.81 + p.x*.36 + crossWave*.75 + elapsed*1.1);
        float filterWave = 1. - smoothstep(.45,1.4,length(fwidth(p))*8.81);
        float crest = smoothstep(.88, .999, phase + crossWave*.075) * smoothstep(-.57,.89,crossWave*.61+chop*.39);
        float shore = (1.-smoothstep(.016,.070,depth)) * (.12+.27*smoothstep(-.28,.81,crossWave));
        float tintDepth = smoothstep(.035,1.12,depth);
        vec3 color = mix(shallow,deep,tintDepth);
        vec3 viewRay = cameraPosition - waterPoint;
        float fresnel = pow(1.-normalize(viewRay).y,3.);
        color = mix(color,sky,.32*fresnel);
        // The outer sea has lower, broken swells. Keep the inland reflections up to the bar.
        float sea = smoothstep(764., 790., abs(p.y));
        float crossSea = sin(p.x*.49-p.y*.23+elapsed*.68);
        float swell = sin(p.y*1.24+p.x*.70-elapsed*1.04+1.25*crossSea+.38*sin(p.x*1.92-p.y*.91));
        float waveBreak = sin(p.x*.82+p.y*.53+sin(p.x*.36+p.y*.28)*1.7-elapsed*.46);
        float brokenGlint = smoothstep(.79,.995,swell)*smoothstep(.40,.89,waveBreak);
        float riverLight = phase*.076+crossWave*.038+chop*.024;
        float seaLight = swell*.052+crossSea*.026+waveBreak*.024;
        color *= 1. + mix(riverLight,seaLight,sea)*filterWave;
        color = mix(color,shine,shore + mix(crest*.27,brokenGlint*.10,sea)*filterWave);
        color = mix(color,sky,smoothstep(18.,71.,length(viewRay))*.80);
        gl_FragColor = vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function fittedProp(root, height, width = Infinity, palette) {
  root.updateMatrixWorld(true);
  const bounds = new T.Box3().setFromObject(root);
  const center = bounds.getCenter(new T.Vector3());
  const extent = bounds.getSize(new T.Vector3());
  const scale = Math.min(height / extent.y, width / Math.max(extent.x, extent.z));
  const centerMatrix = new T.Matrix4().makeTranslation(-center.x, -bounds.min.y, -center.z);
  const fit = new T.Matrix4().makeScale(scale, scale, scale).multiply(centerMatrix);
  const parts = [];
  root.traverse(mesh => {
    if (!mesh.isMesh) return;
    const shape = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    shape.applyMatrix4(new T.Matrix4().multiplyMatrices(fit, mesh.matrixWorld));
    shape.deleteAttribute('uv');
    const colors = new Float32Array(shape.attributes.position.count * 3);
    const c = palette?.[mesh.material.userData.swatch] ?? mesh.material.color;
    const points = shape.attributes.position;
    for (let i = 0; i < points.count; i++) {
      const shade = .76 + .24 * T.MathUtils.clamp(points.getY(i) / height * 1.3, 0, 1);
      colors.set([c.r * shade, c.g * shade, c.b * shade], i * 3);
    }
    shape.setAttribute('color', new T.BufferAttribute(colors, 3));
    parts.push(shape);
  });
  const geometry = mergeGeometries(parts);
  for (const part of parts) part.dispose();
  return geometry;
}

function pineSilhouette() {
  const group = new T.Group();
  const trunk = new T.CylinderGeometry(.065, .13, .86, 7);
  part(group, trunk, 'BarkPine', 0, .40, 0);
  for (let i = 0; i < 4; i++) {
    const width = .54 - i * .10;
    const needles = new T.CylinderGeometry(width * .17, width, .61, 7);
    const tier = part(group, needles, i === 3 ? 'FirTip' : 'LeafPine', 0, .58 + i * .31, 0);
    tier.rotation.y = i * .35;
  }
  return group;
}

const cobble = new T.IcosahedronGeometry(1, 0);
const logShape = new T.CylinderGeometry(1, 1, 1, 7);
const tapered = new T.CylinderGeometry(.47, .64, .36, 8);
function stump() {
  const group = new T.Group();
  part(group, tapered, 'BarkPine', 0, .17, 0);
  part(group, new T.CylinderGeometry(.465, .465, .018, 8), 'WoodLight', 0, .35, 0);
  part(group, new T.CylinderGeometry(.31, .31, .02, 8), 'Wood', 0, .352, 0);
  return group;
}

function tuft() {
  const group = new T.Group();
  const leaves = new T.ConeGeometry(1, 1, 3);
  for (let i = 0; i < 5; i++) {
    const a = i * tau * .382;
    const tip = part(group, leaves, i % 2 ? 'Moss' : 'Grass',
      Math.cos(a) * .09, .19, Math.sin(a) * .09, .085, .36 - i * .031, .041);
    tip.rotation.z = Math.cos(a) * .37;
    tip.rotation.x = Math.sin(a) * .37;
  }
  return group;
}

function meadowFlowers() {
  const group = new T.Group();
  for (let i = 0; i < 5; i++) {
    const a = i * tau * .38;
    const x = Math.cos(a) * (.04 + i * .027), z = Math.sin(a) * (.04 + i * .027);
    const y = .12 + (i % 3) * .051;
    const stem = part(group, logShape, 'Herb', x, y * .51, z, .012, y, .012);
    stem.rotation.z = .14;
    part(group, cobble, i % 3 ? 'FlowerYellow' : 'FlowerViolet', x - .009, y, z, .052, .044, .053);
  }
  return group;
}

function makeProps() {
  return [
    fittedProp(pineSilhouette(), 1.7, .83),
    fittedProp(placeholder('oak'), 1.62, .84),
    fittedProp(placeholder('birch'), 1.73, .76),
    fittedProp(placeholder('stone'), .43, .75),
    fittedProp(placeholder('rush'), .51, .64),
    fittedProp(stump(), .25, .46),
    fittedProp(tuft(), .19, .30),
    fittedProp(placeholder('oak'), 1.55, .84, {
      LeafOakDeep: new T.Color('#9a7854'), LeafOak: new T.Color('#b08b56'), Moss: new T.Color('#b2a06a'),
    }),
    fittedProp(meadowFlowers(), .25, .37),
  ];
}

const propMaterial = new T.MeshStandardMaterial({ roughness: .95, vertexColors: true, flatShading: true });
const contactGeometry = new T.CircleGeometry(1, 16).rotateX(-Math.PI / 2);
const contact = new T.MeshBasicMaterial({ color: '#26372b', transparent: true, depthWrite: false, opacity: .16 });
contact.onBeforeCompile = shader => {
  shader.vertexShader = 'varying vec2 contactUv;\n' + shader.vertexShader
    .replace('#include <uv_vertex>', '#include <uv_vertex>\ncontactUv=uv;');
  shader.fragmentShader = 'varying vec2 contactUv;\n' + shader.fragmentShader
    .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a *= 1.-smoothstep(.06,.50,length(contactUv-.5));');
};

function cover(parent, length, halfWidth, rise, spring, cloth = 'Canvas') {
  const shape = new T.BufferGeometry();
  const points = [];
  const segments = 10;
  for (let i = 0; i < segments; i++) {
    const p = Math.PI * i / segments, n = Math.PI * (i + 1) / segments;
    const a = [halfWidth * Math.cos(p), spring + rise * Math.sin(p), -length / 2];
    const b = [halfWidth * Math.cos(n), spring + rise * Math.sin(n), -length / 2];
    const topA = [a[0], a[1], length / 2];
    const topB = [b[0], b[1], length / 2];
    points.push(...a, ...b, ...topA, ...b, ...topB, ...topA);
  }
  shape.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  shape.computeVertexNormals();
  const mat = new T.MeshStandardMaterial({ color: cloth === 'Linen' ? '#e2d6b8' : '#cbbd9b', side: T.DoubleSide, roughness: .94 });
  const roof = new T.Mesh(shape, mat);
  roof.castShadow = true;
  parent.add(roof);
  for (const z of [-length / 2, 0, length / 2]) {
    for (let i = 0; i < segments; i++) {
      const a = Math.PI * i / segments, b = Math.PI * (i + 1) / segments;
      beam(parent, 'Rope', [halfWidth * Math.cos(a), spring + rise * Math.sin(a) + .008, z],
        [halfWidth * Math.cos(b), spring + rise * Math.sin(b) + .008, z], .019);
    }
  }
}

function wagon() {
  const group = new T.Group();
  const wheels = [];
  box(group, 'WoodDark', 0, .38, 0, .74, .16, 1.28);
  box(group, 'WoodLight', 0, .52, 0, .78, .13, 1.29);
  for (const x of [-.37, .37]) {
    box(group, 'Wood', x, .66, -.01, .072, .28, 1.32);
    box(group, 'WoodLight', x, .81, -.01, .083, .06, 1.34);
    beam(group, 'WoodDark', [x, .44, .53], [x * .84, .35, 1.12], .058);
    for (const z of [-.50, .47]) beam(group, 'WoodDark', [x, .54, z], [x, .89, z], .059);
  }
  for (const z of [-.38, .38]) {
    const shaft = box(group, 'IronDark', 0, .29, z, .92, .073, .076);
    shaft.castShadow = false;
    for (const sign of [-1, 1]) {
      const wheel = new T.Group();
      wheel.position.set(sign * .46, .29, z);
      group.add(wheel);
      wheels.push(wheel);
      const rim = part(wheel, new T.TorusGeometry(.255, .042, 5, 12), 'IronDark', 0, 0, 0);
      rim.rotation.y = Math.PI / 2;
      const hub = part(wheel, logShape, 'WoodDark', 0, 0, 0, .077, .115, .077);
      hub.rotation.z = Math.PI / 2;
      for (let i = 0; i < 8; i++) {
        const angle = i * tau / 8;
        beam(wheel, 'Wood', [0, 0, 0], [0, .245 * Math.sin(angle), .245 * Math.cos(angle)], .033);
      }
    }
  }
  cover(group, 1.07, .4, .37, .80);
  box(group, 'WoodLight', -.12, .62, -.24, .36, .20, .36);
  box(group, 'WoodDark', -.12, .72, -.24, .38, .05, .37);
  part(group, cobble, 'Linen', .17, .65, .22, .19, .16, .21);
  lantern(group, .38, .62, -.64, .42);
  const camp = new T.Group();
  box(camp, 'Cloak', -.82, .96, .04, .89, .049, 1.04).rotation.z = .12;
  for (const z of [-.44, .52]) {
    beam(camp, 'Wood', [-1.25, .02, z], [-1.25, .9, z], .035);
    beam(camp, 'Rope', [-1.25, .88, z], [-1.43, .02, z], .012);
  }
  box(camp, 'Rope', -.79, .024, .01, .82, .024, 1.06);
  box(camp, 'Wood', -.97, .23, -.20, .31, .40, .28);
  box(camp, 'WoodLight', -.97, .45, -.20, .33, .072, .30);
  box(camp, 'Wood', -.60, .13, .27, .27, .24, .36);
  lantern(camp, -1.25, .74, -.42, .40);
  const cargo = new T.Group();
  box(cargo, 'WoodLight', -.01, .73, .51, .40, .29, .26);
  for (const y of [.64, .84]) box(cargo, 'WoodDark', -.01, y, .645, .41, .04, .025);
  part(cargo, cobble, 'Thatch', -.07, .89, .34, .21, .11, .14);
  group.add(camp, cargo);
  for (const fixture of [group, camp, cargo, ...wheels]) batchFixture(fixture);
  return { group, wheels, camp, cargo };
}

function structure(kind) {
  const root = new T.Group();
  if (kind === 'campfire') {
    for (let i = 0; i < 7; i++) {
      const a = i * tau / 7;
      part(root, cobble, i % 2 ? 'Cobble' : 'Stone', Math.cos(a) * .23, .058, Math.sin(a) * .23, .095, .085, .10);
    }
    for (let i = 0; i < 3; i++) {
      const a = i * tau / 3;
      beam(root, 'WoodDark', [Math.cos(a) * .21, .05, Math.sin(a) * .21], [0, .16, 0], .078);
    }
    const flame = new T.Group();
    const shell = new T.Mesh(new T.ConeGeometry(.145, .36, 5), new T.MeshBasicMaterial({ color: '#e9a257' }));
    const core = new T.Mesh(new T.ConeGeometry(.075, .26, 5), new T.MeshBasicMaterial({ color: '#ffdd88' }));
    shell.position.y = .24;
    core.position.y = .22;
    flame.add(shell, core);
    root.add(flame);
    root.userData.flame = flame;
  } else if (kind === 'workbench') {
    for (const x of [-.24, .24]) for (const z of [-.15, .15])
      box(root, 'WoodDark', x, .21, z, .066, .42, .068);
    box(root, 'Wood', 0, .19, 0, .56, .058, .32);
    for (const z of [-.12, 0, .12])
      box(root, 'WoodLight', 0, .45, z, .63, .079, .119);
    box(root, 'Iron', .12, .53, -.08, .15, .095, .1);
    box(root, 'WoodDark', -.17, .52, .073, .13, .05, .077);
  } else {
    for (const side of [-1, 1]) {
      beam(root, 'WoodDark', [0, .69, side * .31], [-.31, .04, side * .37], .042);
      beam(root, 'WoodDark', [0, .69, side * .31], [.31, .04, side * .37], .042);
      beam(root, 'Rope', [0, .65, side * .33], [.38, .028, side * .42], .014);
    }
    beam(root, 'Wood', [0, .68, -.38], [0, .68, .40], .064);
    for (const sign of [-1, 1]) {
      const cloth = box(root, 'Canvas', sign * .151, .35, .002, .71, .038, .74);
      cloth.rotation.z = -sign * 1.135;
    }
    box(root, 'SageCloth', 0, .036, -.012, .38, .066, .57);
    box(root, 'Linen', .02, .073, -.21, .25, .045, .11);
  }
  batchFixture(root);
  return root;
}

// Consolidate rigid fixtures by material while leaving hinged parts and flames independent.
function batchFixture(root) {
  const parts = new Map();
  for (const mesh of [...root.children]) {
    if (!mesh.isMesh || !mesh.userData.tervainPart) continue;
    mesh.updateMatrix();
    const g = mesh.geometry.index ? mesh.geometry.toNonIndexed() : mesh.geometry.clone();
    g.applyMatrix4(mesh.matrix);
    paintGeometry(g, mesh.material.userData.swatch);
    g.deleteAttribute('uv');
    const group = parts.get(mesh.material) ?? [];
    group.push(g);
    parts.set(mesh.material, group);
    mesh.removeFromParent();
  }
  for (const [material, shapes] of parts) {
    const geometry = mergeGeometries(shapes);
    for (const shape of shapes) shape.dispose();
    const mesh = new T.Mesh(geometry, material);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    root.add(mesh);
  }
}

function releaseOwnedModel(model) {
  model.removeFromParent();
  model.traverse(object => {
    if (object.isMesh && ![cobble, logShape, contactGeometry].includes(object.geometry) &&
        object.geometry.type !== 'BoxGeometry') object.geometry.dispose();
  });
}

export class WildernessScene {
  constructor(canvas, getChunk) {
    this.canvas = canvas;
    this.getChunk = getChunk;
    this.data = new Map();
    this.chunks = new Map();
    this.pendingChunks = [];
    this.structures = new Map();
    this.scene = new T.Scene();
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.Fog(sky, 25, 64);
    this.camera = new T.PerspectiveCamera(43, 1, .1, 96);
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.land = meadowMaterial();
    this.water = lakeMaterial();
    this.props = makeProps();
    this.ray = new T.Raycaster();
    this.pointer = new T.Vector2();
    this.pose = new T.Object3D();
    this.cameraGoal = new T.Vector3();
    this.previousGoal = new T.Vector3();
    this.cameraTarget = new T.Vector3();
    this.cameraVelocity = new T.Vector3();
    this.previousActor = new T.Vector3();
    this.cameraLead = new T.Vector3();
    this.bearing = this.cameraBearing = .54;
    this.pitch = this.cameraPitch = .83;
    this.distance = this.cameraDistance = 12.9;
    this.elapsed = 0;
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.scene.add(new T.HemisphereLight('#fff2d6', '#8fa8a8', 2.10));
    this.sun = new T.DirectionalLight('#fff1d3', 2.0);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024, 1024);
    Object.assign(this.sun.shadow.camera, { left: -10, right: 10, top: 10, bottom: -10, far: 35 });
    this.sun.shadow.normalBias = .025;
    this.sun.shadow.bias = -.0003;
    this.scene.add(this.sun, this.sun.target);
    this.survey = new T.Group();
    this.scene.add(this.survey);
    const slots = {
      traveler: { url: 'models/traveler.glb', height: 1.82,
        clips: { idle: 'Idle', walk: 'Walk', run: 'Run', work: 'Work' } },
    };
    const models = new Models(slots);
    this.traveler = models.make('traveler', { animated: true, tracked: false });
    this.traveler.scale.setScalar(.76);
    this.scene.add(this.traveler);
    this.actorReady = models.load().then(() => {
      if (!models.templates.has('traveler')) return;
      const actor = models.make('traveler', { animated: true, tracked: false });
      actor.position.copy(this.traveler.position);
      actor.quaternion.copy(this.traveler.quaternion);
      actor.scale.copy(this.traveler.scale);
      releaseOwnedModel(this.traveler);
      this.traveler = actor;
      this.scene.add(actor);
    });
    this.caravan = wagon();
    this.caravan.group.scale.setScalar(.85);
    this.scene.add(this.caravan.group);
    this.siteWork = new T.Group();
    this.siteWork.visible = false;
    for (const x of [-.24, .24]) {
      for (const z of [-.23, .23]) box(this.siteWork, 'Wood', x, .15, z, .062, .30, .060);
      box(this.siteWork, 'WoodLight', x, .062, 0, .082, .095, .48);
    }
    for (const z of [-.23, .23]) box(this.siteWork, 'WoodDark', 0, .068, z, .49, .083, .066);
    batchFixture(this.siteWork);
    this.scene.add(this.siteWork);
    this.actorContact = new T.Mesh(contactGeometry, contact);
    this.actorContact.scale.set(.41, 1, .32);
    this.wagonContact = new T.Mesh(contactGeometry, contact);
    this.wagonContact.scale.set(.65, 1, .82);
    this.scene.add(this.actorContact, this.wagonContact);
    const at = (x, z) => this.heightAt(x, z);
    this.hoverRing = makeTargetMark(this.scene, at, '#e7efda', false);
    this.greybank = new GreybankScenery(this.scene, (q, r) => this.getCell(q, r));
    this.roadStops = new RoadStopScenery(this.scene, (q, r) => this.getCell(q, r), at);
    this.offshore = new OffshoreScenery(this.scene, (q, r) => this.getCell(q, r), at);
    this.expeditionVessel = makeWildernessVessel();
    this.expeditionVessel.group.scale.setScalar(.45);
    this.scene.add(this.expeditionVessel.group);
    this.selectedRing = makeTargetMark(this.scene, at, '#ebc17a', true);
    this.validRing = makeTargetMark(this.scene, at, '#bce7ae', true);
    this.blockedRing = makeTargetMark(this.scene, at, '#f1a182', true);
    this.routeGeometry = new T.BufferGeometry();
    this.routeMaterial = new T.LineDashedMaterial({ color: '#f4dd9a', dashSize: .13, gapSize: .12,
      transparent: true, opacity: .66, depthWrite: false });
    this.routeLine = new T.Line(this.routeGeometry, this.routeMaterial);
    this.routeLine.renderOrder = 2;
    this.scene.add(this.routeLine);
    const wakeMaterial = new T.MeshBasicMaterial({ color: '#dcefe5', transparent: true,
      depthWrite: false, opacity: .18 });
    const wakeGeometry = new T.RingGeometry(.85, 1, 18).rotateX(-Math.PI / 2);
    this.wakes = Array.from({ length: 5 }, () => {
      const mesh = new T.Mesh(wakeGeometry, wakeMaterial.clone());
      mesh.visible = false;
      this.scene.add(mesh);
      return { mesh, start: -10 };
    });
    this.nextWake = 0;
  }

  reset() {
    for (const chunk of this.chunks.values()) this.releaseChunk(chunk);
    for (const { model } of this.structures.values()) releaseOwnedModel(model);
    this.data.clear();
    this.chunks.clear();
    this.structures.clear();
    this.chunkCenter = null;
    this.pendingChunks = [];
    this.lastRoute = null;
    this.lastStops = null;
    this.lastIslands = null;
    this.offshore.reset();
    this.firstFrame = true;
    this.lastWagon = null;
    this.hover = this.selected = this.placement = null;
    this.terrainRevision = undefined;
    for (const wake of this.wakes) wake.start = -10;
  }

  chunkData(cq, cr) {
    const id = key(cq, cr);
    let chunk = this.data.get(id);
    if (!chunk) {
      chunk = this.getChunk(cq, cr);
      this.data.set(id, chunk);
    }
    return chunk;
  }

  getCell(q, r) {
    const cq = Math.floor(q / size), cr = Math.floor(r / size);
    const data = this.chunkData(cq, cr);
    const i = ((r - cr * size) * size + (q - cq * size)) * 3;
    return { q, r, x: hexX(q, r), z: hexZ(r), height: data[i] ?? -2,
      biome: data[i + 1] ?? 8, resource: data[i + 2] ?? 0 };
  }

  cornerHeight(cell, i) {
    const a = steps[i], b = steps[(i + 5) % 6];
    // Every shared corner uses the same three centers, across chunk boundaries as well.
    return (cell.height + this.getCell(cell.q + a[0], cell.r + a[1]).height +
      this.getCell(cell.q + b[0], cell.r + b[1]).height) / 3;
  }

  rimHeight(cell, i) {
    const neighbor = steps[i >> 1];
    return i % 2 ? (cell.height + this.getCell(cell.q + neighbor[0], cell.r + neighbor[1]).height) * .5
      : this.cornerHeight(cell, i >> 1);
  }

  heightAt(x, z) {
    const { q, r } = hexAt(x, z);
    const cell = this.getCell(q, r);
    const dx = x - cell.x, dz = z - cell.z;
    const sector = ((Math.PI / 2 - Math.atan2(dz, dx) + tau) % tau) / (tau / 12);
    const i = Math.floor(sector), j = (i + 1) % 12;
    const a = rim[i], b = rim[j];
    const det = a[0] * b[1] - a[1] * b[0];
    const u = (b[1] * dx - b[0] * dz) / det, v = (a[0] * dz - a[1] * dx) / det;
    return (1 - u - v) * cell.height + u * this.rimHeight(cell, i) + v * this.rimHeight(cell, j);
  }

  makeChunk(cq, cr) {
    const positions = [], colors = [], edges = [], indices = [];
    const water = [], wet = [], beds = [];
    const plantGroups = this.props.map(() => []);
    const group = new T.Group();
    for (let r = cr * size; r < (cr + 1) * size; r++) {
      for (let q = cq * size; q < (cq + 1) * size; q++) {
        const cell = this.getCell(q, r);
        if (cell.biome === 8) continue;
        const { x, z, height: y, biome, resource } = cell;
        const sample = seedAt(q, r), patch = seedAt(q >> 2, r >> 2);
        const island = this.offshore.reliefAt(q, r);
        const road = biome >= 2 && (this.offshore.roadAt(q, r) || this.roadStops.roadAt(q, r) ||
          this.townActive && greybankRoad(q, r));
        const verts = [[x, y, z], ...rim.map(([dx, dz], i) => [x + dx, this.rimHeight(cell, i), z + dz])];
        const offset = positions.length / 3;
        const floodOffset = water.length / 3;
        const flood = verts.some(([, y]) => y < 0);
        for (const [i, pos] of verts.entries()) {
          positions.push(...pos);
          edges.push(i === 0 ? 1 : 0);
          tint.copy(road ? stopRoadColors[road] ?? roadColor : island?.tint ?? terrainColors[biome] ?? terrainColors[2]);
          tint.multiplyScalar(.91 + .15 * sample + .04 * patch + (i ? 0 : .026));
          colors.push(tint.r, tint.g, tint.b);
          if (flood) {
            water.push(pos[0], .008, pos[2]);
            beds.push(pos[1]);
          }
        }
        for (let i = 0; i < 12; i++) {
          indices.push(offset, offset + i + 1, offset + (i + 1) % 12 + 1);
          if (flood) wet.push(floodOffset, floodOffset + i + 1, floodOffset + (i + 1) % 12 + 1);
        }
        const slot = resource === 1 ? (biome === 6 ? sample > .72 ? 2 : 7 : biome === 3 || sample < .45 ? 0 : 1)
          : resource === 2 ? 3 : resource === 3 ? 4 : resource === -1 ? 5
          : resource === 0 && !road && !island && biome >= 2 && y > .06 && sample < (biome === 5 ? .28 : .22)
            ? (biome === 2 || biome === 5) && sample < .067 ? 8 : 6 : -1;
        if (slot >= 0) plantGroups[slot].push(cell);
      }
    }
    const terrain = new T.BufferGeometry();
    terrain.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    terrain.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
    terrain.setAttribute('cellEdge', new T.Float32BufferAttribute(edges, 1));
    terrain.setIndex(indices);
    terrain.computeVertexNormals();
    const land = new T.Mesh(terrain, this.land);
    land.receiveShadow = true;
    group.add(land);
    if (wet.length) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position', new T.Float32BufferAttribute(water, 3));
      geometry.setAttribute('bed', new T.Float32BufferAttribute(beds, 1));
      geometry.setIndex(wet);
      group.add(new T.Mesh(geometry, this.water));
    }
    for (const [slot, cells] of plantGroups.entries()) {
      if (!cells.length) continue;
      const forest = new T.InstancedMesh(this.props[slot], propMaterial, cells.length);
      const shadows = slot < 5 || slot === 7 ? new T.InstancedMesh(contactGeometry, contact, cells.length) : null;
      const cellsByInstance = [];
      for (const [i, cell] of cells.entries()) {
        const turn = seedAt(cell.q + 227, cell.r - 156);
        const scale = (slot === 6 ? .76 : .85) + turn * .27;
        this.pose.position.set(cell.x, cell.height - .027, cell.z);
        this.pose.rotation.set(0, turn * tau, 0);
        this.pose.scale.set(scale, scale, scale);
        this.pose.updateMatrix();
        forest.setMatrixAt(i, this.pose.matrix);
        forest.setColorAt(i, tint.setScalar(.91 + turn * .18));
        cellsByInstance.push(cell);
        if (shadows) {
          this.pose.position.set(cell.x, cell.height + .019, cell.z);
          this.pose.rotation.set(0, 0, 0);
          this.pose.scale.set(.43, 1, .39);
          this.pose.updateMatrix();
          shadows.setMatrixAt(i, this.pose.matrix);
        }
      }
      forest.userData.resourceCells = slot < 6 || slot === 7 ? cellsByInstance : null;
      forest.computeBoundingSphere();
      forest.receiveShadow = true;
      group.add(forest);
      if (shadows) group.add(shadows);
    }
    this.survey.add(group);
    return { group, land, cq, cr };
  }

  releaseChunk({ group }) {
    group.removeFromParent();
    for (const mesh of group.children) {
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
  }

  updateChunks(q, r, revision) {
    const cq = Math.floor(q / size), cr = Math.floor(r / size);
    const previous = this.chunkCenter;
    const moved = !previous || cq !== previous.cq || cr !== previous.cr;
    const changed = previous && this.terrainRevision !== revision;
    if (!previous) this.terrainRevision = revision;
    if (!moved && !changed && !this.pendingChunks.length) return;
    const within = (i, j, distance) => Math.abs(i - cq) <= distance && Math.abs(j - cr) <= distance;

    if (moved) {
      this.chunkCenter = { cq, cr };
      const fresh = !previous || !within(previous.cq, previous.cr, 1);
      for (const [id, chunk] of this.chunks) {
        if (!fresh && within(chunk.cq, chunk.cr, 3)) continue;
        this.releaseChunk(chunk);
        this.chunks.delete(id);
      }
      const queue = this.pendingChunks = [];
      for (let j = cr - 2; j <= cr + 2; j++) {
        for (let i = cq - 2; i <= cq + 2; i++) {
          if (!this.chunks.has(key(i, j))) queue.push([i, j]);
        }
      }
      // Approach a new border through the already visible outer ring. Keep that
      // ring in place until its neighbors have uploaded, one chunk per frame.
      if (fresh) {
        for (const [i, j] of queue) this.chunks.set(key(i, j), this.makeChunk(i, j));
        queue.length = 0;
      } else {
        queue.sort(([ax, az], [bx, bz]) =>
          Math.hypot(ax - cq, az - cr) - Math.hypot(bx - cq, bz - cr));
      }
    }

    if (changed) {
      this.terrainRevision = revision;
      for (const id of this.data.keys()) if (!this.chunks.has(id)) this.data.delete(id);
      for (const [id, chunk] of this.chunks) {
        if (!within(chunk.cq, chunk.cr, 2)) continue;
        const last = this.data.get(id);
        const current = this.getChunk(chunk.cq, chunk.cr);
        this.data.set(id, current);
        if (last?.length === current.length && current.every((value, i) => value === last[i])) continue;
        this.releaseChunk(chunk);
        this.chunks.set(id, this.makeChunk(chunk.cq, chunk.cr));
      }
    }

    const next = this.pendingChunks.shift();
    if (next) this.chunks.set(key(...next), this.makeChunk(...next));
    if (this.pendingChunks.length) return;
    for (const [id, chunk] of this.chunks) {
      if (within(chunk.cq, chunk.cr, 2)) continue;
      this.releaseChunk(chunk);
      this.chunks.delete(id);
    }
    for (const id of this.data.keys()) {
      const [i, j] = id.split(',').map(Number);
      if (!within(i, j, 3)) this.data.delete(id);
    }
  }

  resize() {
    const { clientWidth: width, clientHeight: height } = this.canvas;
    const ratio = Math.min(devicePixelRatio, 1.5);
    if (!width || !height || (width === this.width && height === this.height && ratio === this.pixelRatio)) return;
    Object.assign(this, { width, height, pixelRatio: ratio });
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width, height, false);
    this.camera.aspect = width / height;
    this.camera.updateProjectionMatrix();
  }

  orbit(dx, dy) {
    this.bearing -= dx * .0088;
    this.pitch = T.MathUtils.clamp(this.pitch + dy * .006, .53, 1.43);
  }

  zoom(delta) {
    this.distance = T.MathUtils.clamp(this.distance * Math.exp(delta * .0012), 7.6, 31);
  }

  direction(x, z) {
    const a = this.cameraBearing, cos = Math.cos(a), sin = Math.sin(a);
    return [x * cos + z * sin, -x * sin + z * cos];
  }

  project(q, r, lift = 0) {
    const cell = this.getCell(q, r);
    const v = new T.Vector3(cell.x, Math.max(cell.height, 0) + lift, cell.z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return [rect.left + (v.x + 1) / 2 * rect.width, rect.top + (1 - v.y) / 2 * rect.height];
  }

  pick(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    this.pointer.set(2 * (clientX - rect.left) / rect.width - 1, 1 - 2 * (clientY - rect.top) / rect.height);
    this.ray.setFromCamera(this.pointer, this.camera);
    const objects = [];
    const occupied = model => {
      const cell = hexAt(model.position.x, model.position.z);
      model.traverseVisible(object => {
        if (!object.isMesh) return;
        object.userData.targetCell = cell;
        objects.push(object);
      });
    };
    for (const { model } of this.structures.values()) occupied(model);
    if (this.caravan.group.visible) occupied(this.caravan.group);
    if (this.expeditionVessel.group.visible) occupied(this.expeditionVessel.group);
    this.greybank.pickInto(objects);
    this.roadStops.pickInto(objects);
    this.offshore.pickInto(objects);
    for (const chunk of this.chunks.values()) {
      objects.push(chunk.land);
      for (const child of chunk.group.children) {
        if (child.userData.resourceCells) objects.push(child);
      }
    }
    const [hit] = this.ray.intersectObjects(objects, false);
    if (!hit) return null;
    const resource = hit.object.userData.resourceCells?.[hit.instanceId];
    if (resource) return { q: resource.q, r: resource.r };
    if (hit.object.userData.targetCell) return hit.object.userData.targetCell;
    // A ray through water aims at its visible surface, not at a distant cell on its bed.
    if (hit.point.y < 0) {
      const water = this.ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
      if (water) {
        const cell = hexAt(water.x, water.z);
        if (this.getCell(cell.q, cell.r).height < 0) return cell;
      }
    }
    return hexAt(hit.point.x, hit.point.z);
  }

  updateStructures(placements) {
    const remaining = new Set();
    for (const entry of placements) {
      const cq = Math.floor(entry.q / size), cr = Math.floor(entry.r / size);
      if (!this.chunks.has(key(cq, cr))) continue;
      const id = key(entry.q, entry.r);
      const existing = this.structures.get(id);
      remaining.add(id);
      if (!existing || existing.kind !== entry.kind) {
        if (existing) releaseOwnedModel(existing.model);
        const model = structure(entry.kind);
        const cell = this.getCell(entry.q, entry.r);
        model.position.set(cell.x, cell.height, cell.z);
        model.rotation.y = .12 + seedAt(entry.q, entry.r) * .11;
        this.scene.add(model);
        this.structures.set(id, { model, kind: entry.kind });
      }
      const flame = this.structures.get(id).model.userData.flame;
      if (flame && !this.reduced.matches) {
        flame.scale.set(1.04, 1 + .13 * Math.sin(this.elapsed * 7.9 + entry.q), 1);
        flame.rotation.y = this.elapsed * .9;
      }
    }
    for (const [id, { model }] of this.structures) {
      if (remaining.has(id)) continue;
      releaseOwnedModel(model);
      this.structures.delete(id);
    }
  }

  updateFocus(state) {
    const mark = (ring, at) => {
      if (!at) { ring.set(null); return; }
      const p = this.getCell(at.q, at.r);
      ring.set(p.biome === 8 ? null : { x: p.x, z: p.z, radius: radius * .90, floor: 0 });
    };
    mark(this.hoverRing, this.placement ? null : this.hover);
    mark(this.selectedRing, this.selected);
    mark(this.validRing, this.placement?.valid ? this.placement : null);
    mark(this.blockedRing, this.placement && !this.placement.valid ? this.placement : null);
    const route = state.route ?? [];
    this.routeLine.visible = route.length >= 2;
    if (this.routeLine.visible) {
      const routeKey = route.join(',');
      if (routeKey !== this.lastRoute) {
        this.lastRoute = routeKey;
        const points = [];
        for (let i = 0; i + 1 < route.length; i += 2) {
          const cell = this.getCell(route[i], route[i + 1]);
          points.push(new T.Vector3(cell.x, Math.max(.02, cell.height + .055), cell.z));
        }
        if (points.length === 1) points.unshift(new T.Vector3(state.x, state.height + .055, state.z));
        const old = this.routeLine.geometry;
        this.routeLine.geometry = new T.BufferGeometry().setFromPoints(points);
        old.dispose();
        this.routeLine.computeLineDistances();
      }
    } else this.lastRoute = null;
  }

  updateActors(state, dt) {
    const { x, z, height, facing = 0, speed = 0, work, caravan } = state;
    this.traveler.visible = !state.interior;
    this.traveler.position.set(x, state.interior ? state.caravan.height : height, z);
    let angle = facing - this.traveler.rotation.y;
    this.traveler.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (this.firstFrame ? 1 : ease(16, dt));
    const wet = height < -.025;
    const pose = work && speed < .11 ? 'work' : speed > 3.45 && !wet ? 'run' : speed > .11 ? 'walk' : 'idle';
    this.traveler.userData.animate?.(pose, dt, work?.progress, Math.max(.53, Math.min(1.4, speed / 2.6)));
    this.actorContact.position.set(x, height + .027, z);
    this.actorContact.visible = !wet && !state.interior;
    if (wet && speed > .21 && !this.reduced.matches && this.elapsed >= this.nextWake) {
      const wake = this.wakes.reduce((old, next) => next.start < old.start ? next : old);
      wake.start = this.elapsed;
      wake.mesh.position.set(x, .019, z);
      this.nextWake = this.elapsed + .17;
    }
    for (const wake of this.wakes) {
      const age = this.elapsed - wake.start;
      wake.mesh.visible = age < .73;
      if (wake.mesh.visible) {
        const spread = .17 + age * .41;
        wake.mesh.scale.set(spread, 1, spread * .83);
        wake.mesh.material.opacity = .24 * Math.max(0, 1 - age / .73);
      }
    }
    const cart = this.caravan;
    const cartPose = caravan ?? { x, z, height, facing, mode: 'parked' };
    cart.group.visible = !!caravan && !state.town;
    this.wagonContact.visible = !!caravan && caravan.mode !== "unbuilt" && cartPose.height >= 0;
    angle = cartPose.facing - cart.group.rotation.y;
    cart.group.rotation.y += Math.atan2(Math.sin(angle), Math.cos(angle)) * (this.firstFrame ? 1 : ease(11, dt));
    cart.group.position.set(cartPose.x, cartPose.height, cartPose.z);
    cart.camp.visible = cartPose.mode === 'camp';
    cart.camp.scale.x = cartPose.campSide === 1 ? -1 : 1;
    cart.cargo.visible = !!state.cargo?.some(count => count > 0);
    this.wagonContact.position.set(cartPose.x, cartPose.height + .035, cartPose.z);
    if (this.lastWagon && cartPose.mode === 'hitched') {
      const travel = Math.hypot(cartPose.x - this.lastWagon.x, cartPose.z - this.lastWagon.z);
      if (travel < 2) for (const wheel of cart.wheels) wheel.rotation.x = (wheel.rotation.x + travel / .25) % tau;
    }
    this.lastWagon = cartPose;
    const vessel = this.expeditionVessel;
    vessel.group.visible = !!state.voyage;
    if (vessel.group.visible) {
      vessel.group.position.copy(cart.group.position);
      vessel.group.rotation.y = cart.group.rotation.y + Math.PI;
      if (state.voyage.form === 'ship') {
        const at = hexAt(cartPose.x, cartPose.z);
        const mooring = !state.voyage.moving && state.trade?.stops.find(stop =>
          stop.waterQ === at.q && stop.waterR === at.r && stop.berthQ != null);
        if (mooring) {
          const bank = this.getCell(mooring.berthQ, mooring.berthR);
          const dx = cartPose.x - bank.x, dz = cartPose.z - bank.z;
          const away = .39 / Math.max(.1, Math.hypot(dx, dz));
          vessel.group.position.x += dx * away;
          vessel.group.position.z += dz * away;
        }
      }
      vessel.sync(state, dt);
    }
  }

  render(state, dt = 0) {
    if (!state) return;
    if (state.seed !== this.seed) { this.reset(); this.seed = state.seed; }
    const townActive = !!state.town;
    if (this.townActive !== townActive) {
      this.reset();
      this.townActive = townActive;
    }
    this.resize();
    dt = Math.max(0, Math.min(.1, dt));
    this.elapsed += dt;
    this.water.uniforms.elapsed.value = this.reduced.matches ? 0 : this.elapsed;
    const stops = state.trade?.stops ?? [];
    const stopSignature = state.seed + '/' + stops.map(stop => [stop.id, stop.q, stop.r, stop.berthQ, stop.waterQ].join(',')).join('/');
    if (this.lastStops !== stopSignature) {
      this.lastStops = stopSignature;
      this.roadStops.setStops(stops);
    }
    const islands = state.offshore?.islands ?? [];
    const sites = state.offshore?.sites ?? [];
    const islandSignature = [state.seed, islands.map(island => [island.id, island.q, island.r, island.berthQ, island.berthR]),
      sites.map(site => [site.id, site.q, site.r, site.kind])].join('/');
    if (islandSignature !== this.lastIslands) {
      this.lastIslands = islandSignature;
      this.offshore.setLayout(islands, sites);
    }
    this.updateChunks(state.q, state.r, state.terrainRevision);
    this.updateStructures(state.placements ?? []);
    this.greybank.sync(state, dt);
    this.roadStops.sync(state, dt);
    this.offshore.sync(state, dt);
    this.siteWork.visible = state.work?.kind.startsWith('build-') ?? false;
    if (this.siteWork.visible) {
      const plot = this.getCell(state.work.q, state.work.r);
      this.siteWork.position.set(plot.x, plot.height, plot.z);
      this.siteWork.scale.y = .55 + state.work.progress * .68;
    }
    this.updateActors(state, dt);
    this.updateFocus(state);

    const blend = this.firstFrame ? 1 : ease(11, dt);
    const pitch = Math.max(this.pitch, .84 + T.MathUtils.smoothstep(this.distance, 17, 31) * .41);
    this.cameraBearing += (this.bearing - this.cameraBearing) * blend;
    this.cameraPitch += (pitch - this.cameraPitch) * blend;
    const narrow = 1 - T.MathUtils.smoothstep(this.camera.aspect, .55, 1.05);
    this.cameraDistance += (this.distance * (1 + narrow * .18) - this.cameraDistance) * blend;
    const foot = this.traveler.position;
    this.cameraGoal.set(foot.x, Math.max(foot.y, -.1) + .68, foot.z);
    const cameraDt = this.firstFrame ? 0 : dt;
    leadCamera(this.cameraLead, this.previousActor, foot, cameraDt, !this.reduced.matches);
    this.cameraGoal.add(this.cameraLead);
    followCamera(this.cameraTarget, this.cameraVelocity, this.previousGoal, this.cameraGoal, cameraDt, 9);
    const horizontal = this.cameraDistance * Math.cos(this.cameraPitch);
    this.camera.position.set(this.cameraTarget.x + Math.sin(this.cameraBearing) * horizontal,
      this.cameraTarget.y + this.cameraDistance * Math.sin(this.cameraPitch),
      this.cameraTarget.z + Math.cos(this.cameraBearing) * horizontal);
    this.camera.lookAt(this.cameraTarget);
    this.sun.target.position.set(foot.x, foot.y, foot.z);
    this.sun.position.set(foot.x - 6, foot.y + 13, foot.z + 4);
    this.firstFrame = false;
    this.renderer.render(this.scene, this.camera);
  }
}
