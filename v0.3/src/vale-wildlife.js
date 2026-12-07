import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { pigment } from './art.js';

const TAU = Math.PI * 2;
const round = new T.SphereGeometry(1, 7, 5);
const facet = new T.IcosahedronGeometry(1, 0);
const cone = new T.ConeGeometry(1, 1, 4);
const slab = new T.BoxGeometry(1, 1, 1);
const pose = new T.Object3D();
const swatches = new Map();
const coats = new T.MeshStandardMaterial({ vertexColors: true, roughness: .86, flatShading: true });
const shadowGeo = new T.CircleGeometry(1, 12).rotateX(-Math.PI / 2);
const shadowTint = new T.MeshBasicMaterial({ color: pigment('LeafPine'), opacity: .23, transparent: true, depthWrite: false });
const templates = new Map();

const add = (color, at, size, geometry = round, rotation = [0, 0, 0]) => ({ color, at, size, geometry, rotation });

function assemble(parts) {
  const buffers = parts.map(({ color, at, size, geometry, rotation }) => {
    const buffer = geometry.index ? geometry.toNonIndexed() : geometry.clone();
    pose.position.fromArray(at);
    pose.rotation.fromArray(rotation);
    pose.scale.fromArray(size);
    pose.updateMatrix();
    buffer.applyMatrix4(pose.matrix);
    const tint = swatches.get(color) ?? new T.Color(pigment(color));
    swatches.set(color, tint);
    const positions = buffer.getAttribute('position');
    const rgb = new Float32Array(positions.count * 3);
    for (let i = 0; i < positions.count; i++) {
      const shade = T.MathUtils.clamp(.91 + positions.getY(i) * .18, .82, 1.06);
      rgb.set([tint.r * shade, tint.g * shade, tint.b * shade], i * 3);
    }
    buffer.setAttribute('color', new T.BufferAttribute(rgb, 3));
    return buffer;
  });
  const geometry = mergeGeometries(buffers);
  buffers.forEach((buffer) => buffer.dispose());
  return geometry;
}

function feet(width, length, hip, front, back, color) {
  const limb = assemble([
    add(color, [0, -length * .41, 0], [.042, length * .57, .055]),
    add(color, [0, -length + .021, .033], [.047, .041, .066], facet),
  ]);
  return [-1, 1].flatMap(side => [
    { geometry: limb, at: [side * width, hip, front], sign: side },
    { geometry: limb, at: [side * width, hip, back], sign: -side },
  ]);
}

function eyes(y, z, width, color = 'Coal') {
  return [-1, 1].map(side => add(color, [side * width, y, z], [.013, .014, .014], facet));
}

function cat() {
  const body = assemble([
    add('Clay', [0, .305, -.05], [.118, .13, .285]),
    add('Ivory', [0, .266, .09], [.093, .076, .127]),
    add('Clay', [0, .415, .225], [.12, .105, .115]),
    add('Ivory', [0, .379, .315], [.083, .047, .048]),
    add('Bristle', [0, .403, .362], [.027, .019, .018], facet),
    ...eyes(.431, .318, .071),
    ...[-1, 1].map(side => add('Clay', [side * .079, .525, .222], [.060, .174, .055], cone, [0, Math.PI / 4, side * -.24])),
  ]);
  const tail = assemble([
    add('Clay', [0, .100, -.079], [.04, .17, .042], round, [-.72, 0, 0]),
    add('Clay', [0, .252, -.153], [.037, .127, .037], round, [-.18, 0, 0]),
    add('Bristle', [.018, .344, -.149], [.043, .053, .043], facet),
  ]);
  return { body, limbs: feet(.084, .234, .235, .124, -.207, 'Clay'), tail, tailAt: [0, .315, -.28], radius: [.14, .33] };
}

function dog() {
  const body = assemble([
    add('Hide', [0, .40, -.064], [.172, .197, .34]),
    add('Ivory', [0, .347, .235], [.112, .154, .115]),
    add('Hide', [0, .535, .294], [.134, .161, .15]),
    add('Ivory', [0, .476, .422], [.089, .058, .14]),
    add('Coal', [0, .492, .535], [.054, .039, .049], facet),
    ...eyes(.567, .413, .078),
    ...[-1, 1].map(side => add('Leather', [side * .132, .504, .267], [.054, .177, .082], round, [.14, 0, side * .21])),
  ]);
  const tail = assemble([
    add('Hide', [0, .09, -.13], [.044, .082, .171], round, [.46, 0, 0]),
    add('Ivory', [0, .144, -.263], [.044, .055, .069], facet),
  ]);
  return { body, limbs: feet(.127, .28, .28, .146, -.262, 'Hide'), tail, tailAt: [0, .458, -.362], radius: [.195, .42] };
}

function rodent(kind) {
  const squirrel = kind === 'squirrel', rat = kind === 'rat';
  const size = squirrel ? 1.35 : rat ? 1.06 : .78;
  const coat = squirrel ? 'Clay' : rat ? 'Bristle' : 'Driftwood';
  const scale = parts => parts.map(spec => ({ ...spec, at: spec.at.map(x => x * size), size: spec.size.map(x => x * size) }));
  const body = assemble(scale([
    add(coat, [0, .093, -.037], [.090, .091, .139]),
    add('Ivory', [0, .068, .028], [.061, .043, .076]),
    add(coat, [0, .119, .080], [.069, .058, .08]),
    add(coat, [0, .090, .143], [.043, .039, .071], facet),
    ...[-1, 1].flatMap(side => [
      add(coat, [side * .044, .178, .056], [squirrel ? .026 : .036, squirrel ? .071 : .052, .019], round, [0, 0, side * -.25]),
      add('Ochre', [side * .054, .177, .069], [.019, .025, .012]),
      add('Ivory', [side * .06, .022, .07], [.025, .03, .04], facet),
    ]),
    ...eyes(.132, .121, .052),
  ]));
  const tail = assemble(scale(squirrel ? [
    add('Leather', [0, .11, -.109], [.072, .174, .078], round, [-.46, 0, 0]),
    add('Clay', [0, .243, -.134], [.084, .146, .079], round, [.22, 0, 0]),
    add('Ivory', [0, .33, -.118], [.070, .078, .068], facet),
  ] : [
    add('Clay', [0, -.03, -.080], [.019, .021, .095], round, [-.24, 0, 0]),
    add('Clay', [.02, -.065, -.207], [.014, .016, .103], round, [0, -.23, 0]),
  ]));
  return { body, tail, tailAt: [0, .091 * size, -.145 * size], radius: [.09 * size, .18 * size] };
}

function frog() {
  const body = assemble([
    add('Herb', [0, .125, -.04], [.135, .115, .174]),
    add('Moss', [0, .103, .098], [.130, .065, .095]),
    add('Ivory', [0, .063, .134], [.101, .030, .059]),
    ...[-1, 1].flatMap(side => [
      add('LeafShade', [side * .103, .189, .088], [.053, .05, .052]),
      add('Wheat', [side * .11, .203, .124], [.026, .025, .023]),
      add('Coal', [side * .112, .207, .144], [.017, .010, .008]),
      add('Herb', [side * .149, .066, -.12], [.068, .067, .104], round, [0, side * -.44, 0]),
      add('Herb', [side * .112, .023, .139], [.048, .029, .079], round, [0, side * .24, 0]),
    ]),
  ]);
  return { body, radius: [.19, .20] };
}

function turtle() {
  const body = assemble([
    add('DeepMoss', [0, .146, -.054], [.248, .168, .306]),
    add('Ochre', [0, .088, -.042], [.226, .071, .279]),
    add('Moss', [0, .269, -.064], [.196, .064, .236]),
    add('RoofMoss', [0, .32, -.103], [.104, .026, .129], facet),
    add('RoofMoss', [-.118, .285, .011], [.066, .025, .088], facet),
    add('RoofMoss', [.117, .285, -.113], [.066, .025, .091], facet),
    add('Herb', [0, .145, .260], [.082, .061, .124]),
    add('LeafShade', [0, .148, .349], [.073, .062, .081]),
    add('Herb', [0, .070, -.331], [.048, .036, .114], facet),
    ...eyes(.174, .405, .047),
  ]);
  const limb = assemble([add('Herb', [0, .007, 0], [.106, .042, .061], facet)]);
  const limbs = [-1, 1].flatMap(side => [
    { geometry: limb, at: [side * .176, .043, .119], sign: side },
    { geometry: limb, at: [side * .176, .043, -.194], sign: -side },
  ]);
  return { body, limbs, radius: [.24, .36] };
}

function bird() {
  const body = assemble([
    add('SlateLight', [0, .025, 0], [.106, .072, .216]),
    add('Ivory', [0, -.033, .016], [.075, .042, .159]),
    add('Slate', [0, .060, .160], [.081, .064, .092]),
    add('Ochre', [0, .048, .263], [.033, .072, .038], cone, [Math.PI / 2, 0, 0]),
    add('SlateWool', [0, .013, -.253], [.088, .023, .112], facet),
    ...eyes(.078, .205, .056),
  ]);
  const limbs = [-1, 1].map(side => ({ at: [side * .075, .038, .026], sign: side, geometry: assemble([
    add('Slate', [side * .158, 0, -.023], [.24, .025, .12], facet, [0, side * .36, 0]),
    add('SlateWool', [side * .324, -.003, -.104], [.186, .019, .077], facet, [0, side * .55, 0]),
  ]) }));
  return { body, limbs, radius: [.18, .16] };
}

function worm() {
  const limb = assemble([add('ClothRed', [0, .038, 0], [.052, .04, .072], round)]);
  const limbs = Array.from({ length: 6 }, (_, i) => ({ geometry: limb, at: [0, 0, .18 - i * .066], sign: i }));
  return { limbs, radius: [.065, .22] };
}

function template(kind) {
  if (!templates.has(kind)) {
    const make = { cat, dog, turtle, frog, bird, worm }[kind];
    templates.set(kind, make ? make() : rodent(kind));
  }
  return templates.get(kind);
}

function instance(kind) {
  const model = template(kind);
  const root = new T.Group();
  const body = new T.Group();
  root.add(body);
  if (model.body) body.add(new T.Mesh(model.body, coats));
  const limbs = (model.limbs ?? []).map(({ geometry, at, sign }) => {
    const mesh = new T.Mesh(geometry, coats);
    mesh.position.fromArray(at);
    body.add(mesh);
    return { mesh, at, sign };
  });
  let tail;
  if (model.tail) {
    tail = new T.Mesh(model.tail, coats);
    tail.position.fromArray(model.tailAt);
    body.add(tail);
  }
  let shadow;
  if (kind !== 'bird' && kind !== 'worm') {
    shadow = new T.Mesh(shadowGeo, shadowTint);
    shadow.position.y = .016;
    shadow.scale.set(model.radius[0], 1, model.radius[1]);
    root.add(shadow);
  }
  return { root, body, tail, limbs, shadow };
}

const habitats = [
  { id: 'westbank-cat', kind: 'cat', speed: .65, rest: 3, points: [[-10.8, 3.5], [-9.45, 4.52], [-8.87, 3.07], [-10.52, 2.91]] },
  { id: 'landing-dog', kind: 'dog', speed: 1.08, rest: 2, points: [[-7.56, 1.65], [-5.96, 1.76], [-6.05, .19], [-7.79, .36]] },
  { id: 'rillford-dog', kind: 'dog', speed: 1.0, rest: 3, points: [[10.46, 2.35], [11.95, 1.72], [12.61, 2.91], [11.04, 3.55]] },
  { id: 'belfry-cat', kind: 'cat', speed: .67, rest: 4, points: [[11.13, -2.85], [12.62, -1.86], [12.28, -1], [10.75, -1.55]] },
  { id: 'store-mouse', kind: 'mouse', speed: 1.15, rest: 2, start: 4, end: 9.5, points: [[-11.35, 4.35], [-11.01, 4.64], [-11.75, 5.13], [-12.22, 4.52]] },
  { id: 'lane-rat', kind: 'rat', speed: 1.35, rest: 4, start: 19, end: 5.5, points: [[-10.88, -.48], [-11.44, -.13], [-12.21, .23], [-11.92, -.72]] },
  { id: 'orchard-squirrel', kind: 'squirrel', speed: 1.30, rest: 5, start: 5.2, end: 18.4, points: [[-12.58, 6.09], [-11.2, 5.55], [-10.37, 5.94], [-11.49, 6.93]] },
  { id: 'hill-squirrel', kind: 'squirrel', speed: 1.4, rest: 5, start: 5.4, end: 18.6, points: [[8.08, -3.25], [7.26, -1.84], [8.23, -1.36], [8.87, -2.48]] },
  { id: 'rush-frog', kind: 'frog', speed: .56, rest: 4, start: 15, end: 10, shore: true, points: [[-2.72, 5.35], [-2.28, 6.00], [-2.57, 6.71], [-2.93, 6.29]] },
  { id: 'ferry-frog', kind: 'frog', speed: .51, rest: 6, start: 17, end: 9, shore: true, points: [[2.67, -2.07], [2.27, -2.43], [2.48, -3.17], [2.89, -2.71]] },
  { id: 'mud-turtle', kind: 'turtle', speed: .24, rest: 8, start: 6.1, end: 18.5, shore: true, points: [[-2.25, -4.13], [-2.13, -4.88], [-2.59, -5.70], [-2.88, -5.08]] },
  { id: 'lane-worm', kind: 'worm', speed: .095, rest: 0, start: 5.5, end: 19, crossing: true, points: [[-14.86, -1.0], [-14.7, -.33], [-14.42, .35], [-14.55, 1.14]] },
  { id: 'southward-bird', kind: 'bird', style: 0, start: 4.8, end: 19.65 },
  { id: 'following-bird', kind: 'bird', style: 1, start: 4.8, end: 19.65 },
  { id: 'upstream-bird', kind: 'bird', style: 2, start: 5.7, end: 19.25 },
];

function positiveMod(number, n) { return ((number % n) + n) % n; }
function stableRandom(n) { return positiveMod(Math.sin(n * 91.352) * 49397.21, 1); }

function isAwake(hour, { start, end }) {
  if (start === undefined) return true;
  return start < end ? hour >= start && hour < end : hour >= start || hour < end;
}

function nearOpen([x, z], free) {
  if (free(x, z)) return [x, z];
  for (let i = 0; i < 24; i++) {
    const angle = i * 2.399963, distance = .24 * Math.sqrt(i + 1);
    const px = x + Math.cos(angle) * distance, pz = z + Math.sin(angle) * distance;
    if (free(px, pz)) return [px, pz];
  }
  return null;
}

function hasLane(from, to, free) {
  const steps = Math.max(1, Math.ceil(Math.hypot(to[0] - from[0], to[1] - from[1]) / .22));
  for (let i = 1; i <= steps; i++) {
    const t = i / steps;
    if (!free(T.MathUtils.lerp(from[0], to[0], t), T.MathUtils.lerp(from[1], to[1], t))) return false;
  }
  return true;
}

function plan({ points, speed, rest, crossing }, free) {
  const stops = points.map(point => nearOpen(point, free)).filter(Boolean);
  const first = stops[0];
  if (!first) return null;
  const segments = [];
  let time = 0;
  let from = first;
  function append(to, seconds) {
    const dx = to[0] - from[0], dz = to[1] - from[1];
    const moving = Math.hypot(dx, dz) > .02;
    if (!moving && !seconds) return;
    const duration = moving ? Math.hypot(dx, dz) / speed : seconds;
    segments.push({ from, to, yaw: moving ? Math.atan2(dx, dz) : segments.at(-1)?.yaw ?? -.4, moving, start: time, duration });
    time += duration;
    from = to;
  }
  for (let i = 1; i < stops.length; i++) {
    const to = stops[i];
    if (!hasLane(from, to, free)) continue;
    if (!crossing && !hasLane(to, first, free)) continue;
    append(to, 0);
    append(to, rest * (.45 + stableRandom(i + to[0])));
  }
  if (!crossing) append(first, 0);
  return { first, segments, length: time, crossing };
}

function sampleRoute(route, t) {
  if (!route.length) return { x: route.first[0], z: route.first[1], yaw: 0.6, moving: false };
  const phase = route.crossing ? Math.min(t, route.length) : positiveMod(t, route.length);
  const segment = route.segments.find(entry => entry.start + entry.duration > phase) ?? route.segments.at(-1);
  const amount = T.MathUtils.clamp((phase - segment.start) / segment.duration, 0, 1);
  return { x: T.MathUtils.lerp(segment.from[0], segment.to[0], amount), z: T.MathUtils.lerp(segment.from[1], segment.to[1], amount),
    yaw: segment.yaw, moving: segment.moving };
}

const waryAnimals = new Set(['squirrel', 'mouse', 'rat', 'frog']);
const escapeTurns = [0, .45, -.45, .9, -.9, 1.4, -1.4];

function yieldToTraveler(animal, sample, player, elapsed) {
  if (!player || !waryAnimals.has(animal.habitat.kind)) return sample;
  const from = animal.detour ?? sample;
  const dx = from.x - player.x, dz = from.z - player.z;
  const distance = Math.hypot(dx, dz);
  const startled = distance < (player.speed > 2.2 ? 1.6 : .58);
  if (!startled && !animal.detour) return sample;

  if (startled) {
    const away = distance > .01 ? Math.atan2(dx, dz) : (player.facing ?? 0) + Math.PI;
    const step = Math.min(elapsed * Math.max(.95, animal.habitat.speed * 1.55),
      Math.max(0, 1.12 - Math.hypot(from.x - sample.x, from.z - sample.z)));
    if (step > .001) {
      for (const turn of escapeTurns) {
        const yaw = away + turn;
        const x = from.x + Math.sin(yaw) * step, z = from.z + Math.cos(yaw) * step;
        if (Math.hypot(x - player.x, z - player.z) <= distance ||
            !animal.free(x, z) || !hasLane([sample.x, sample.z], [x, z], animal.free)) continue;
        animal.detour = { x, z, yaw };
        return { ...animal.detour, moving: true, startled: true };
      }
    }
    if (!animal.detour) animal.detour = { x: from.x, z: from.z, yaw: away };
    return { ...animal.detour, moving: false, startled: true };
  }

  const backX = sample.x - from.x, backZ = sample.z - from.z;
  const remaining = Math.hypot(backX, backZ);
  const step = elapsed * animal.habitat.speed;
  if (remaining <= step) {
    if (Math.hypot(sample.x - player.x, sample.z - player.z) < .58)
      return { ...animal.detour, moving: false };
    animal.detour = null;
    return sample;
  }
  const x = from.x + backX * step / remaining, z = from.z + backZ * step / remaining;
  if (Math.hypot(x - player.x, z - player.z) < .58)
    return { ...animal.detour, moving: false };
  animal.detour = { x, z, yaw: Math.atan2(backX, backZ) };
  return { ...animal.detour, moving: step > 0 };
}

function followOpenLane(animal, sample, elapsed) {
  const previous = animal.lastFooting;
  if (!previous || !animal.free(previous.x, previous.z)) {
    animal.routeBend = null;
    const open = nearOpen([sample.x, sample.z], animal.free);
    return open ? { ...sample, x: open[0], z: open[1] } : null;
  }
  const from = [previous.x, previous.z];
  const goal = [sample.x, sample.z];
  const pace = sample.startled ? Math.max(.95, animal.habitat.speed * 1.55) : animal.habitat.speed;
  const step = pace * elapsed;
  if (animal.routeBend && Math.hypot(animal.routeBend[0] - previous.x, animal.routeBend[1] - previous.z) <= step)
    animal.routeBend = null;
  const direct = !animal.routeBend && hasLane(from, goal, animal.free);
  if (!animal.routeBend && !direct) {
    const heading = Math.atan2(sample.x - previous.x, sample.z - previous.z);
    const goalOpen = animal.free(...goal);
    search: for (const reach of [.40, .68, 1.02]) {
      for (const turn of [.68, -.68, 1.13, -1.13, 1.65, -1.65, 2.1, -2.1]) {
        const yaw = heading + turn;
        const bend = [previous.x + reach * Math.sin(yaw), previous.z + reach * Math.cos(yaw)];
        if (hasLane(from, bend, animal.free) && (!goalOpen || hasLane(bend, goal, animal.free))) {
          animal.routeBend = bend;
          break search;
        }
      }
    }
  }
  const target = animal.routeBend ?? goal;
  const dx = target[0] - previous.x, dz = target[1] - previous.z;
  const distance = Math.hypot(dx, dz);
  if (direct && distance <= step + .001) return sample;
  if (step > .001 && distance > .001) {
    const t = Math.min(1, step / distance);
    const x = previous.x + dx * t, z = previous.z + dz * t;
    if (direct || hasLane(from, [x, z], animal.free)) return { ...sample, x, z, yaw: Math.atan2(dx, dz), moving: true };
    animal.routeBend = null;
  }
  return { ...sample, x: previous.x, z: previous.z, yaw: previous.yaw, moving: false };
}

function flight(t, style) {
  const period = style === 2 ? 54 : 39;
  const phase = positiveMod(t + (style === 2 ? 17 : -style * 1.17), period) / 29;
  if (phase >= 1) return null;
  const forward = style === 2 ? -1 : 1;
  return {
    x: forward * T.MathUtils.lerp(-23, 23, phase), z: (style === 2 ? 5.5 : -2.8 + style * .94) + Math.sin(phase * TAU) * 3.2,
    y: 2.75 + Math.sin(phase * Math.PI) * 1.54 + style * .21, yaw: Math.atan2(forward * 46, Math.cos(phase * TAU) * 3.2 * TAU), moving: true,
  };
}

function flightHeight(sample, terrain, obstacles) {
  const base = sample.y + Math.max(0, terrain);
  let y = base;
  for (const { min, max } of obstacles) {
    const dx = Math.max(0, min.x - sample.x, sample.x - max.x);
    const dz = Math.max(0, min.z - sample.z, sample.z - max.z);
    const clearance = T.MathUtils.smoothstep(Math.hypot(dx, dz), .32, 4.2);
    y = Math.max(y, T.MathUtils.lerp(max.y + .55, base, clearance));
  }
  return y;
}

const vocalIntervals = { cat: 26, dog: 22, bird: 12, frog: 17 };

export class ValeWildlife {
  constructor(scene, core, { clearings = [], flightObstacles = [], reduced = globalThis.matchMedia?.('(prefers-reduced-motion: reduce)') } = {}) {
    this.core = core;
    this.reduced = reduced;
    this.flightObstacles = flightObstacles;
    this.cues = [];
    this.wildlife = [];
    this.lastTime = undefined;
    const permanent = clearings.filter(({ radius }) => Number.isFinite(radius) && radius > 0);
    for (const [i, habitat] of habitats.entries()) {
      const free = (x, z) => {
        if (permanent.some(point => Math.hypot(x - point.x, z - point.z) < point.radius + .08) ||
            core.WildlifeClear?.(x, z) === false) return false;
        const depth = core.WaterDepth(x, z, false);
        return depth <= (habitat.shore ? .32 : .025);
      };
      const route = habitat.kind === 'bird' ? null : plan(habitat, free);
      if (habitat.kind !== 'bird' && !route) continue;
      const model = instance(habitat.kind);
      model.root.name = habitat.id;
      model.root.visible = false;
      scene.add(model.root);
      this.wildlife.push({ ...model, habitat, route, free, clock: 0.7 + i * 2.63, nextCue: 8 + i * 6,
        result: { id: habitat.id, kind: habitat.kind, x: 0, y: 0, z: 0, activity: '', distance: Infinity } });
    }
  }

  frame(time, hour, player, playing = true) {
    const elapsed = T.MathUtils.clamp(time - (this.lastTime ?? time), 0, .12);
    if (this.lastTime === undefined) for (const animal of this.wildlife) animal.root.rotation.y = .6;
    this.lastTime = time;
    const daylightHour = positiveMod(Number.isFinite(hour) ? hour : 7.55, 24);
    const reduced = this.reduced?.matches ?? false;
    for (const animal of this.wildlife) {
      const { habitat, route, root, body, tail, limbs, shadow, result } = animal;
      const { kind } = habitat;
      const nightPet = (kind === 'cat' || kind === 'dog') && (daylightHour < 5.75 || daylightHour >= 20.5);
      if (!nightPet) animal.sleeping = false;
      if (playing && !animal.sleeping && !animal.detour) animal.clock += elapsed;
      animal.gaitClock = (animal.gaitClock ?? animal.clock) + (playing && !animal.sleeping ? elapsed : 0);
      const awake = isAwake(daylightHour, habitat);
      const cycle = Math.floor(animal.clock / 92);
      const crossingTime = kind === 'worm'
        ? positiveMod(animal.clock, 92) - (7 + stableRandom(cycle + 3) * 29) : 0;
      let sample = !awake || kind === 'worm' && (crossingTime < 0 || crossingTime >= route.length) ? null
        : kind === 'bird' ? flight(animal.clock + (habitat.style === 1 ? -2.63 : 0), habitat.style)
        : sampleRoute(route, kind === 'worm' ? crossingTime : animal.clock);
      if (!sample) {
        animal.detour = null;
        animal.lastFooting = animal.routeBend = null;
      } else if (kind !== 'bird') {
        if (playing) sample = yieldToTraveler(animal, sample, player, elapsed);
        sample = followOpenLane(animal, sample, elapsed);
        if (sample) animal.lastFooting = sample;
      }
      if (nightPet && sample && !sample.moving) animal.sleeping = true;
      const resting = !!animal.sleeping;
      const distance = sample ? Math.hypot(sample.x - (player?.x ?? -10), sample.z - (player?.z ?? 3)) : Infinity;
      root.visible = distance < (kind === 'worm' ? 8 : kind === 'bird' ? 26 : 18);
      result.distance = distance;
      if (!root.visible) continue;
      const terrain = this.core.Height(sample.x, sample.z);
      const ground = kind === 'bird' ? flightHeight(sample, terrain, this.flightObstacles) : terrain;
      const swimming = habitat.shore && ground < -.035;
      const surface = swimming ? Math.max(ground, kind === 'turtle' ? -.12 : -.075) : ground;
      const pace = animal.gaitClock * ({ dog: 10, cat: 9, turtle: 4, bird: 13, frog: 6 }[kind] ?? 15);
      const stepping = sample.moving && !reduced;
      const hop = kind === 'frog' ? .15 * Math.pow(Math.max(0, Math.sin(pace * .65)), 2) :
        kind === 'squirrel' ? .075 * Math.max(0, Math.sin(pace)) : .018 * (1 - Math.cos(pace * 2));
      root.position.set(sample.x, surface + (stepping && kind !== 'bird' && !swimming ? hop : 0), sample.z);
      const turn = Math.atan2(Math.sin(sample.yaw - root.rotation.y), Math.cos(sample.yaw - root.rotation.y));
      root.rotation.y += turn * (1 - Math.exp(-elapsed * 14));
      const posture = resting ? .59 : 1;
      body.scale.y = reduced ? posture : T.MathUtils.damp(body.scale.y, posture, 8, elapsed);
      if (tail) tail.rotation.y = reduced ? 0 : Math.sin(pace + .7) * (kind === 'dog' ? .44 : sample.moving ? .22 : .09);
      if (shadow) {
        shadow.visible = !swimming;
        shadow.position.y = ground - root.position.y + .023;
      }
      for (const { mesh, at, sign } of limbs) {
        if (kind === 'bird') mesh.rotation.z = sign * (stepping ? Math.sin(pace) * .68 : .12);
        else if (kind === 'turtle') mesh.rotation.y = stepping ? sign * Math.sin(pace) * .34 : 0;
        else if (kind === 'worm') {
          mesh.position.x = stepping ? Math.sin(pace * .46 - sign * .64) * .023 : 0;
          mesh.position.z = at[2] + (stepping ? Math.sin(pace * .39 - sign * .71) * .016 : 0);
          mesh.position.y = stepping ? Math.abs(Math.sin(pace * .44 - sign * .64)) * .014 : 0;
        } else mesh.rotation.x = stepping ? sign * Math.sin(pace) * .42 : 0;
      }
      result.x = sample.x;
      result.y = root.position.y;
      result.z = sample.z;
      result.activity = resting ? 'sleeping' : kind === 'bird' ? 'flying' : swimming ? 'swimming' :
        sample.startled ? 'startled' : sample.moving ? 'moving' : 'resting';
      if (playing && distance < 8 && !resting && vocalIntervals[kind] && animal.clock >= animal.nextCue) {
        animal.nextCue = animal.clock + vocalIntervals[kind] * (1 + .6 * stableRandom(animal.clock));
        if (this.cues.length < 6) this.cues.push({ kind, x: sample.x, z: sample.z, distance });
      }
    }
  }

  drainCues() { return this.cues.splice(0); }

  get snapshot() { return this.wildlife.filter(({ root }) => root.visible).map(({ result }) => ({ ...result })); }
}
