import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const puntWaterLevel = .007;
export const puntDeckHeight = .193;
export const puntWidth = .816;
export const puntLength = 2.12;

// Merge this into the existing water material and add soloPuntWake(p, elapsed)
// to its shoreline/ripple intensity. No independent surface or depth layer.
export const puntWakeGLSL = `
uniform vec4 puntWake;
float soloPuntWake(vec2 p, float elapsed) {
  if (puntWake.w <= .001) return 0.;
  vec2 heading = vec2(sin(puntWake.z), cos(puntWake.z));
  vec2 point = p - puntWake.xy;
  float behind = -dot(point, heading) - 1.01;
  float across = abs(dot(point, vec2(heading.y, -heading.x)));
  float spread = .18 + max(behind, 0.) * .34;
  float interval = across - spread;
  float width = .016 + .027 * max(behind, 0.) + fwidth(across) * .57;
  float flank = 1. - smoothstep(width, width + .095, abs(interval));
  float decay = smoothstep(.006, .23, behind) * (1. - smoothstep(.37, 1.82, behind));
  float tremor = .80 + .20*sin(across*25. + behind*10. - elapsed*4.);
  float eddy = (1.-smoothstep(.024,.10,across)) * (1. - smoothstep(.3, .9, behind));
  return puntWake.w * .22 * decay * tremor * max(flank, .19*eddy);
}`;

const wood = {
  soaked: '#604a37',
  hull: '#926a40',
  reed: '#aa8653',
  deck: '#c5a16b',
  ash: '#a68457',
  rib: '#775a3e',
  rope: '#d4ba8b',
  brass: '#ab8f5e',
  iron: '#4c5350',
  cloth: '#568177',
  straw: '#c4af7f',
  cap: '#829381',
  line: '#8f7861',
};
const slice = [
  // z; inside floor half-width, rail half-width; keel, deck and gunwale heights
  [-1.00, .264, .317, -.045, .222, .294],
  [-.81, .315, .368, -.108, .192, .279],
  [-.42, .333, .390, -.122, .184, .273],
  [ .03, .353, .406, -.127, .184, .271],
  [ .48, .332, .384, -.114, .187, .279],
  [ .80, .281, .335, -.072, .219, .313],
  [1.02, .227, .277, -.008, .270, .357],
];
const plankBox = new T.BoxGeometry();
const wedge = new T.CylinderGeometry(1, 1, 1, 8);
const faceted = new T.IcosahedronGeometry(1, 0);
const cylinder = new T.CylinderGeometry(1, 1, 1, 10);

function hullPoint(station, side, fraction) {
  const [z, narrow, wide, bottom,, top] = station;
  return [side * T.MathUtils.lerp(narrow, wide, fraction), T.MathUtils.lerp(bottom, top, fraction), z];
}

function skin(geometry, tone) {
  const color = new T.Color(wood[tone]);
  const position = geometry.getAttribute('position');
  const normals = geometry.getAttribute('normal');
  const swatches = new Float32Array(position.count * 3);
  for (let i = 0; i < position.count; i++) {
    const height = T.MathUtils.smoothstep(position.getY(i),-.14,.39);
    const up = (normals.getY(i) + 1) * .5;
    const stain = Math.sin(position.getZ(i) * 9.1 + position.getX(i) * 3.5);
    const paint = .79 + .14 * height + .06 * up + .033 * stain;
    swatches.set([color.r * paint, color.g * paint, color.b * paint], i * 3);
  }
  geometry.setAttribute('color', new T.BufferAttribute(swatches, 3));
  return geometry;
}

function assembling() {
  const pieces = [];
  const transform = new T.Object3D();
  const from = new T.Vector3(), to = new T.Vector3(), axis = new T.Vector3(0,1,0);
  const family = {
    piece(base, tone, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) {
      transform.position.set(x,y,z);
      transform.scale.set(sx,sy,sz);
      transform.rotation.set(rx,ry,rz);
      transform.updateMatrix();
      const geometry = base.index ? base.toNonIndexed() : base.clone();
      geometry.applyMatrix4(transform.matrix);
      geometry.deleteAttribute('uv');
      pieces.push(skin(geometry, tone));
    },
    plank(tone, x,y,z,w,h,d,rx=0,ry=0,rz=0) {
      family.piece(plankBox,tone,x,y,z,w,h,d,rx,ry,rz);
    },
    rod(tone, a,b,width,depth=width) {
      from.fromArray(a);
      to.fromArray(b).sub(from);
      transform.position.copy(from).addScaledVector(to,.5);
      transform.scale.set(width,to.length(),depth);
      transform.quaternion.setFromUnitVectors(axis,to.normalize());
      transform.updateMatrix();
      const shape = plankBox.toNonIndexed();
      shape.applyMatrix4(transform.matrix);
      shape.deleteAttribute('uv');
      pieces.push(skin(shape,tone));
    },
    surface(tone, points) {
      const shaped = new T.BufferGeometry();
      shaped.setAttribute('position',new T.Float32BufferAttribute(points.flat(),3));
      shaped.computeVertexNormals();
      pieces.push(skin(shaped,tone));
    },
    finish() {
      const table = mergeGeometries(pieces);
      for (const piece of pieces) piece.dispose();
      return table;
    },
  };
  return family;
}

function hullSides(art) {
  const bands = [[0,.375,'soaked'],[.367,.737,'hull'],[.729,1,'reed']];
  for (let i = 0; i+1 < slice.length; i++) {
    const rear = slice[i], fore = slice[i+1];
    for (const side of [-1,1]) {
      for (const [low, high, tone] of bands) {
        const v = hullPoint(rear,side,low);
        const w = hullPoint(fore,side,low);
        const x = hullPoint(rear,side,high);
        const y = hullPoint(fore,side,high);
        // Keep these triangles outward facing on either side of the keel.
        art.surface(tone,side > 0 ? [v,x,w,x,y,w] : [v,w,x,x,w,y]);
      }
      art.rod('rib',hullPoint(rear,side,1),hullPoint(fore,side,1),.040,.054);
      const seamA = hullPoint(rear,side,.738), seamB = hullPoint(fore,side,.738);
      seamA[0] += side*.005;
      seamB[0] += side*.005;
      art.rod('soaked',seamA,seamB,.009,.014);
    }
    const a = hullPoint(rear,-1,0), b = hullPoint(rear,1,0);
    const c = hullPoint(fore,-1,0), d = hullPoint(fore,1,0);
    art.surface('soaked',[a,b,c,c,b,d]);
  }
  for (const end of [slice[0],slice.at(-1)]) {
    for (const [low,high,tone] of bands) {
      const a = hullPoint(end,-1,low), b = hullPoint(end,1,low);
      const c = hullPoint(end,-1,high), d = hullPoint(end,1,high);
      art.surface(tone,end[0] < 0 ? [a,c,b,c,d,b] : [a,b,c,c,b,d]);
    }
    art.rod('rib',hullPoint(end,-1,1),hullPoint(end,1,1),.039,.048);
    for (const x of [-.192,.192])
      art.piece(wedge,'iron',x,end[5]-.075,end[0]+Math.sign(end[0])*.008,.019,.024,.019,Math.PI/2);
  }
}

function deckFittings(art) {
  const deckPlanks = ['deck','ash','deck','deck','reed'];
  for (let i=0; i<13; i++) {
    const z = -.897+i*.147;
    const t = Math.abs(z);
    const floor = t > .57 ? .186 + (t-.57) * .119 : .184;
    const breadth = Math.max(.489,.706 - Math.max(0,t-.24)*.344);
    const tilt = t > .57 ? -.115*Math.sign(z) : 0;
    art.plank(deckPlanks[i % deckPlanks.length], 0, floor-.016, z, breadth, .032, .141, tilt);
    for (const side of [-1,1])
      art.piece(wedge,'rib',side*breadth*.42,floor+.001,z,.008,.013,.009);
  }
  for (const i of [1,3,5]) {
    const section = slice[i];
    const [z, narrow, wide,, floor, rail] = section;
    for (const side of [-1,1]) {
      art.rod('rib',[side*(narrow-.015),floor,z],[side*(wide-.012),rail-.004,z],.036,.045);
      art.rod('rope',[side*(wide+.007),rail-.060,z],[side*(wide+.010),rail-.018,z],.015,.029);
    }
  }
  for (const x of [-.232,.232]) art.plank('soaked',x,.236,-.612,.071,.098,.118);
  art.plank('ash',0,.291,-.609,.618,.049,.201);
  art.plank('deck',0,.315,-.619,.603,.021,.169);
  // A folded sling and spare lashing stay under the stern thwart.
  art.plank('cloth',-.143,.362,-.612,.209,.065,.150,0,-.12);
  art.plank('rope',-.137,.394,-.614,.042,.027,.153,0,-.12);
  // Front mooring cleat and neat coil, away from the standing deck.
  art.plank('rib',.075,.286,.754,.041,.122,.059);
  art.plank('ash',.075,.346,.754,.146,.037,.058);
  for (let i=0; i<11; i++) {
    const a = Math.PI*2*i/11, b = Math.PI*2*(i+1)/11;
    const ring = .079 - (i % 3 > 0 ? .002 : 0);
    art.rod('rope',[-.125+Math.cos(a)*ring,.235,-.848+Math.sin(a)*ring],
      [-.125+Math.cos(b)*ring,.235,-.848+Math.sin(b)*ring],.020);
  }
  for (const z of [-.57,.43])
    art.plank('rope',.301,.273,z,.066,.022,.046,0,.25);
  art.piece(faceted,'straw',-.211,.259,.772,.114,.072,.129,0,-.42);
  art.rod('line',[-.210,.302,.673],[-.200,.298,.849],.016);
  art.piece(cylinder,'brass',-.231,.317,.463,.050,.049,.047,0,0,.041);
  art.piece(cylinder,'cap',-.232,.351,.463,.044,.039,.045);
}

function puntPoleGeometry() {
  const art = assembling();
  art.rod('ash', [0, 0, -.92], [0, 0, .82], .034, .030);
  art.plank('deck', 0, .002, .773, .059, .056, .206, 0, -.045);
  art.plank('iron', 0, .005, .873, .053, .046, .019, 0, -.045);
  return art.finish();
}

export function makeReedPunt() {
  const root = new T.Group();
  root.name = 'Rillbank reed punt';
  const model = new T.Group();
  root.add(model);
  const deck = new T.Object3D();
  deck.name = 'Standing deck at the punting station';
  deck.position.set(-.066,puntDeckHeight,-.067);
  root.add(deck);
  const draw = assembling();
  hullSides(draw);
  deckFittings(draw);
  const geometry = draw.finish();
  const poleGeo = puntPoleGeometry();
  const material = new T.MeshStandardMaterial({ vertexColors:true,roughness:.92,flatShading:true,side:T.DoubleSide });
  const hull = new T.Mesh(geometry,material);
  hull.castShadow = hull.receiveShadow = true;
  const pole = new T.Mesh(poleGeo, material);
  pole.castShadow = pole.receiveShadow = true;
  pole.position.set(.311, .263, -.02);
  model.add(hull, pole);
  root.visible = false;
  let lastX, lastZ, angle = 0, seconds = 0, motion = 0, polePhase = 0;
  const wakeUniform = { value: new T.Vector4(0,0,0,0) };

  function sync(boat, dt, { reducedMotion = false, snap = false } = {}) {
    root.visible = !!boat && Number.isFinite(boat.x) && Number.isFinite(boat.z);
    if (!root.visible) {
      lastX = lastZ = undefined;
      motion = 0;
      wakeUniform.value.w = 0;
      return;
    }
    const delta = Math.min(.12,Math.max(0,dt ?? 0));
    seconds += delta;
    const previous = Number.isFinite(lastX);
    const movement = previous ? Math.hypot(boat.x-lastX,boat.z-lastZ) : 0;
    const jump = snap || !previous || movement > 2;
    const direction = Number.isFinite(boat.facing) ? boat.facing : 0;
    const difference = direction-angle;
    angle += Math.atan2(Math.sin(difference),Math.cos(difference)) * (jump ? 1 : 1-Math.exp(-13*delta));
    const speed = !jump && delta > 0 ? movement/delta : 0;
    motion += (T.MathUtils.clamp(speed/2.8,0,1)-motion) * (jump ? 1 : 1-Math.exp(-7*delta));
    lastX = boat.x;
    lastZ = boat.z;
    const floating = reducedMotion ? 0 : (.008+.007*motion)*Math.sin(seconds*2.34);
    root.position.set(boat.x,puntWaterLevel+floating,boat.z);
    root.rotation.y = angle;
    // The player anchor remains level and moves with the hull's slight heave.
    // Apply a few degrees of roll to the model only so feet remain easy to align.
    model.rotation.z = reducedMotion ? 0 : Math.sin(seconds*1.87)*(.015+.028*motion);
    model.rotation.x = reducedMotion ? 0 : Math.sin(seconds*2.36+.8)*(.011+.022*motion);
    const poling = !!boat.aboard && !reducedMotion && motion > .03;
    if (poling) {
      polePhase += delta * (1.6 + motion * 2.4);
      const s = Math.sin(polePhase);
      const c = Math.cos(polePhase);
      const active = T.MathUtils.clamp(motion * 1.4, 0, 1);
      pole.position.set(
        T.MathUtils.lerp(.311, .245, active),
        T.MathUtils.lerp(.263, .52 - .14 * Math.max(0, s), active),
        T.MathUtils.lerp(-.02, .06 - .28 * s, active),
      );
      pole.rotation.set(
        T.MathUtils.lerp(-.004, .52 + .24 * s, active),
        T.MathUtils.lerp(-.005, -.10 * c, active),
        T.MathUtils.lerp(0, -.18, active),
      );
    } else {
      const relax = jump || reducedMotion ? 1 : 1 - Math.exp(-9 * delta);
      pole.position.x += (.311 - pole.position.x) * relax;
      pole.position.y += (.263 - pole.position.y) * relax;
      pole.position.z += (-.02 - pole.position.z) * relax;
      pole.rotation.x += (-.004 - pole.rotation.x) * relax;
      pole.rotation.y += (-.005 - pole.rotation.y) * relax;
      pole.rotation.z += (0 - pole.rotation.z) * relax;
    }
    wakeUniform.value.set(boat.x,boat.z,angle,reducedMotion ? 0 : motion);
  }

  function deckPosition(target = new T.Vector3()) {
    return deck.getWorldPosition(target);
  }

  function dispose() {
    root.removeFromParent();
    geometry.dispose();
    poleGeo.dispose();
    material.dispose();
    wakeUniform.value.w = 0;
  }

  return { root, hull, pole, wakeUniform, sync, deckPosition, dispose, get motion() { return motion; } };
}
