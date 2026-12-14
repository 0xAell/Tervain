import * as T from 'three';
import { Reflector } from 'three/addons/objects/Reflector.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { box, beam, lantern, part } from './models.js';
import { RiverLife, skiffMooring } from './river-life.js';
import { PracticalLights, waterLampCount } from './practical-lights.js';
import { daylight, dressSurface, environment, heroOcclude, paintGeometry, pigment } from './art.js';
import { hexTerrain, WorldView } from './world-view.js';
import { makeObjectHighlight, makeObjectiveChevron, makeTargetMark } from './target-mark.js';
import { makeTownDressing, makeTownSite } from './town-scene.js';
import { makeCampaignSite } from './campaign-scene.js';
import { Wading, rippleCount, wadingUniforms } from './wading.js';
import { CombatEffects } from './combat-effects.js';
import { LivingCast } from './living-vale.js';
import { ValeWildlife } from './vale-wildlife.js';
import { InteriorView } from './interior.js';
import { GatherTool } from './gather-tool.js';
import { HandheldTorch } from './handheld-torch.js';
import { inferWorkStyle, triggerActorRecoil } from './actor-motion.js';
import { REALM_STATIONS, WorldVessels } from './world-vessels.js';

const V = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z);
const smooth = (x) => Math.max(0, Math.min(1, x));
const TAU = Math.PI * 2;
const siteMarkerRadius = [0.94, 0.65, 0.90, 0.81, 0.82, 0.59, 0.59];
const siteMarkerHeight = [1.29, 1.47, 1.55, 1.7, 4.25, 2.06, 2.04];
const focusTones = { nearby: '#bed9ce', hover: environment.paper, selected: environment.gold };
const buildingSlots = new Set(['cottage', 'reedhouse', 'posthouse']);
const animatedStations = new Set(['common-oven', 'camp-hearth']);
const litStations = new Set(['common-oven', 'camp-hearth', 'herb-garden']);
const nodeGroundCover = { pine: 0.65, timber: 0.95, stone: 0.55, copper: 0.55, rush: 0.35, nettle: 0.3 };
const riverMask = 1.6;
const contactShadowGeo = new T.CircleGeometry(1, 14);
contactShadowGeo.rotateX(-Math.PI / 2);
const contactShadowMat = new T.MeshBasicMaterial({
  color: '#1b2b28',
  transparent: true,
  opacity: 0.24,
  depthWrite: false,
});
function addContactShadow(target, radius = 0.4) {
  const disc = new T.Mesh(contactShadowGeo, contactShadowMat);
  disc.position.y = 0.025;
  disc.scale.setScalar(radius);
  disc.renderOrder = 1;
  target.add(disc);
  return disc;
}

function settleScenery(object, core, radius) {
  const { x, y, z } = object.position;
  const edge = radius * 0.7;
  const low = Math.min(
    core.Height(x + edge, z), core.Height(x - edge, z),
    core.Height(x, z + edge), core.Height(x, z - edge),
  );
  // Set roots, piers, and rocks into sloping ground so the downhill edge does not float.
  object.position.y -= Math.min(0.12, Math.max(0, y - low) * 0.6);
}

function fitMasonryFooting(object, core) {
  // Keep the sill, steps and roof at their authored heights. Extend only the
  // buried bottom course of the plinth where the hex grade falls away.
  object.updateWorldMatrix(true, true);
  const courseTop = object.position.y + .065 * object.scale.y;
  const world = new T.Vector3();
  const bounds = new T.Box3();
  object.traverse((mesh) => {
    if (!mesh.isMesh) return;
    const geometry = mesh.geometry;
    if (!geometry.boundingBox) geometry.computeBoundingBox();
    if (bounds.copy(geometry.boundingBox).applyMatrix4(mesh.matrixWorld).min.y > courseTop) return;

    const vertices = geometry.getAttribute('position');
    const bottomCourse = [];
    let extension = 0;
    for (let i = 0; i < vertices.count; i++) {
      world.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      if (world.y > courseTop) continue;
      bottomCourse.push(i);
      extension = Math.max(extension, world.y - (core.Height(world.x, world.z) - .018));
    }
    if (extension <= .001) return;

    mesh.geometry = geometry.clone();
    const fitted = mesh.geometry.getAttribute('position');
    const inverse = mesh.matrixWorld.clone().invert();
    for (const i of bottomCourse) {
      world.fromBufferAttribute(vertices, i).applyMatrix4(mesh.matrixWorld);
      world.y -= extension;
      world.applyMatrix4(inverse);
      fitted.setXYZ(i, world.x, world.y, world.z);
    }
    mesh.geometry.computeBoundingBox();
    mesh.geometry.computeBoundingSphere();
  });
}

function visibleMeshes(object, target, meshes, targets) {
  if (!object.visible) return;
  if (object.isMesh) {
    meshes.push(object);
    targets.set(object, target);
  }
  for (const child of object.children) visibleMeshes(child, target, meshes, targets);
}
function batch(p) {
  p.updateMatrixWorld(true);
  const worldInverse = p.matrixWorld.clone().invert(),
    batches = new Map(),
    repeated = new Map(),
    drop = [];
  p.traverse((o) => {
    if (
      !o.isMesh ||
      o.isSkinnedMesh ||
      o.morphTargetInfluences ||
      Array.isArray(o.material) ||
      o.userData.tervainPart
    )
      return;
    const key = o.geometry.uuid + o.material.uuid;
    const group = repeated.get(key) ?? [];
    group.push(o);
    repeated.set(key, group);
  });
  for (const group of repeated.values()) {
    if (group.length < 2) continue;
    const first = group[0],
      instanced = new T.InstancedMesh(first.geometry, first.material, group.length);
    group.forEach((o, i) => {
      instanced.setMatrixAt(i, worldInverse.clone().multiply(o.matrixWorld));
      o.removeFromParent();
    });
    instanced.castShadow = first.castShadow;
    instanced.receiveShadow = first.receiveShadow;
    instanced.computeBoundingSphere();
    p.add(instanced);
  }
  p.traverse((o) => {
    if (!o.userData.tervainPart) return;
    const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
    g.applyMatrix4(worldInverse.clone().multiply(o.matrixWorld));
    for (const key of Object.keys(g.attributes))
      if (!['position', 'normal', 'color'].includes(key)) g.deleteAttribute(key);
    if (!g.hasAttribute('color')) paintGeometry(g, o.material.userData.swatch);
    const group = batches.get(o.material) ?? [];
    group.push(g);
    batches.set(o.material, group);
    drop.push(o);
  });
  for (const o of drop) o.removeFromParent();
  for (const [m, geometries] of batches) {
    const g = mergeGeometries(geometries),
      mesh = new T.Mesh(g, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    p.add(mesh);
    geometries.forEach((g) => g.dispose());
  }
}
const riverVertex = `
#include <fog_pars_vertex>
uniform mat4 textureMatrix;
varying vec4 reflectionUV;
attribute float bank;
attribute float bed;
varying float vBank;
varying float vBed;
varying vec3 vPos;
void main(){
 reflectionUV=textureMatrix*vec4(position,1.);vBank=bank;vBed=bed;vPos=(modelMatrix*vec4(position,1.0)).xyz;
 vec4 mvPosition=viewMatrix*vec4(vPos,1.0);
 gl_Position=projectionMatrix*mvPosition;
 #include <fog_vertex>
}
`;
const riverFragment = `
#include <fog_pars_fragment>
uniform float t, dusk;
uniform sampler2D tDiffuse;
uniform vec4 swimmer, splash;
uniform vec4 wader, wadeRipples[${rippleCount}];
uniform float wadeWake, wadeActive;
uniform vec4 riverLamps[${waterLampCount}];
uniform vec3 lampTint;
uniform vec3 deepWater, flowWater, bankWater, reflectionTint, wave, foam;
varying vec4 reflectionUV;
varying float vBank;
varying float vBed;
varying vec3 vPos;
float hash(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+1.),u.x),u.y);}
void main(){
 if(vBank>${riverMask})discard;
 vec2 p=vPos.xz;
 float flow=noise(vec2(p.x*1.7,p.y*.62-t*.42)),small=noise(vec2(p.x*7.8,p.y*2.5-t*1.15));
 float waves=sin(p.y*6.-t*2.3+flow*5.+p.x*.9)+.5*sin(p.y*11.7-t*3.1+small*3.);
 float shallows=smoothstep(-2.3,.1,vBank);
 vec3 deep=mix(deepWater,flowWater,flow);
 vec3 col=mix(deep,bankWater,shallows*.80);
 vec2 uv=reflectionUV.xy/reflectionUV.w + vec2(flow-.5,small-.5)*vec2(.005,.0035);
 vec3 reflected=texture2D(tDiffuse,clamp(uv,vec2(.002),vec2(.998))).rgb;
 col=mix(col,clamp(reflected,vec3(0),vec3(1.4))*reflectionTint,.29+.11*(1.-shallows));
 col*=mix(vec3(1.),vec3(.33,.49,.69),dusk);
 // Reflected glass follows the current. Broader, softer light comes from taller posts.
 float lampWash=0.;
 for(int i=0;i<${waterLampCount};i++){
   vec4 lamp=riverLamps[i];
   vec2 spill=(p-lamp.xz)*vec2(1.,.77);
   spill.x+=(small-.5)*.22;
   float radius=1.08+.52*max(0.,lamp.y);
   float falloff=clamp(1.-dot(spill,spill)/(radius*radius),0.,1.);
   lampWash+=falloff*falloff*lamp.w;
 }
 col+=lampTint*lampWash*(.28+.59*pow(small,2.));
 col+=wave*.43*smoothstep(1.08,1.46,waves)*(.12+.36*flow);
 // Terrain depth clips the true shoreline. This sampled bed only softens the wet edge.
 float rim=1.-smoothstep(.018,.10,abs(vBed+.044+.025*waves));
 col=mix(col,foam*.79,rim*(.07+.20*small));
 vec2 delta=p-swimmer.xy;
 float behind=-dot(delta,swimmer.zw), across=abs(dot(delta,vec2(-swimmer.w,swimmer.z)));
 float wake=(1.-smoothstep(.012,.082,abs(across-(.15+.26*behind))))*smoothstep(-.15,.18,behind)*(1.-smoothstep(.35,2.1,behind));
 float d=length(p-splash.xy),age=splash.z;
 float ring=1.-smoothstep(.014,.075,abs(d-.12-age*1.12));
 float second=(1.-smoothstep(.018,.062,abs(d+.19-age*.91)))*smoothstep(.2,.45,age);
 float disturbance=(ring+.55*second)*(1.-smoothstep(.30,1.85,age))*splash.w;
 col+=foam*.64*(wake*.6+disturbance)*(.55+.45*small);
 if(wadeActive>.5){
   vec2 stepDelta=p-wader.xy;
   float trail=-dot(stepDelta,wader.zw), offset=abs(dot(stepDelta,vec2(-wader.w,wader.z)));
   float arms=1.-smoothstep(.023,.105,abs(offset-(.18+.34*trail)));
   float legWake=arms*smoothstep(-.15,.20,trail)*(1.-smoothstep(.26,1.38,trail))*wadeWake;
   float footRings=0.;
   for(int i=0;i<${rippleCount};i++){
     vec4 impulse=wadeRipples[i];
     if(impulse.w>0.){
       float age=impulse.z;
       float radius=length(p-impulse.xy);
       float outer=1.-smoothstep(.020,.073,abs(radius-.10-age*.92));
       float inner=1.-smoothstep(.017,.065,abs(radius-.03-age*.64));
       footRings+=(outer+.36*inner)*(1.-smoothstep(.15,1.30,age))*impulse.w;
     }
   }
   col=mix(col,foam*.90,min(.50,(legWake*.48+footRings*.64)*(.72+.28*small)));
 }
 float opacity=mix(.89,.68,shallows)*mix(.74,1.,smoothstep(.02,.36,-vBed));
 gl_FragColor=vec4(col,opacity);
 #include <colorspace_fragment>
 #include <fog_fragment>
}
`;
function landscape(core, scene, softwareRenderer, riverLamps) {
  const n = softwareRenderer ? 112 : 178,
    span = 92,
    field = core.Landscape(n, span);
  const positions = [],
    banks = [],
    bed = [],
    indices = [];
  const green = new T.Color(pigment('LeafShade')),
    dry = new T.Color(pigment('Grass')),
    sand = new T.Color(pigment('Bank')),
    trail = new T.Color(pigment('Trail'));
  const color = new T.Color();
  const gridStrength = { value: 1 };
  function road(x, z) {
    let s = Math.abs(z - (0.45 * Math.sin(x * 0.57) + 0.55));
    if (x < -7) s = Math.min(s, Math.abs(x + 8 + (z + 2) * 0.17) + Math.max(0, z - 1) * 1.3);
    if (x > 6) s = Math.min(s, Math.abs(x - 10.4 + z * 0.18) + Math.max(0, z - 1));
    return s;
  }
  function groundColor(px, pz, distantBank) {
    const x = Math.min(n - 0.0001, Math.max(0, (px / span + 0.5) * n));
    const z = Math.min(n - 0.0001, Math.max(0, (pz / span + 0.5) * n));
    const a = (Math.floor(x) + Math.floor(z) * (n + 1)) * 2 + 1;
    const u = x % 1,
      v = z % 1;
    const bank = distantBank ?? T.MathUtils.lerp(
      T.MathUtils.lerp(field[a], field[a + 2], u),
      T.MathUtils.lerp(field[a + (n + 1) * 2], field[a + (n + 2) * 2], u),
      v,
    );
    const d =
      0.49 +
      0.21 * Math.sin(px * 0.73 + Math.cos(pz * 0.44)) +
      0.2 * Math.sin(pz * 0.28 + px * 0.26) +
      0.09 * Math.sin(px * 2.1 + pz * 1.31);
    const c = color
      .copy(green)
      .lerp(dry, smooth(d * 0.8))
      .lerp(sand, smooth((1.7 - bank) * 0.68));
    if (bank > 1) c.lerp(trail, smooth((1.65 - road(px, pz)) * 0.98));
    c.multiplyScalar(0.97 + 0.034 * Math.sin(px * 4.7 - pz * 3.4));
    if (bank < -0.1) c.multiplyScalar(0.42);
    return c;
  }
  for (let z = 0, i = 0; z <= n; z++)
    for (let x = 0; x <= n; x++, i++) {
      const px = (x / n - 0.5) * span,
        pz = (z / n - 0.5) * span;
      positions.push(px, -pz, 0);
      banks.push(field[i * 2 + 1]);
      bed.push(field[i * 2]);
      if (x < n && z < n) {
        const a = i,
          b = i + 1,
          c = i + n + 1,
          d = c + 1;
        indices.push(a, c, b, b, c, d);
      }
    }
  const soil = new T.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
  soil.onBeforeCompile = (shader) => {
    shader.uniforms.gridStrength = gridStrength;
    shader.vertexShader =
      'attribute float hexEdge, hexShow; varying float cellEdge, cellShow; varying vec2 groundXZ;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n groundXZ=position.xz; cellEdge=hexEdge; cellShow=hexShow;',
      );
    shader.fragmentShader =
      `uniform float gridStrength; varying float cellEdge, cellShow; varying vec2 groundXZ;
      float fieldHash(vec2 v){return fract(sin(dot(v,vec2(73.19,157.31)))*17341.21);}
      float fieldNoise(vec2 p){vec2 cell=floor(p),f=fract(p);f=f*f*(3.-2.*f);
        return mix(mix(fieldHash(cell),fieldHash(cell+vec2(1,0)),f.x),mix(fieldHash(cell+vec2(0,1)),fieldHash(cell+1.),f.x),f.y);}
    ` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
       float patches=fieldNoise(groundXZ*1.9+.31*fieldNoise(groundXZ))-.5;
       float detail=(fieldNoise(groundXZ*7.2)-.5)*(1.-smoothstep(.035,.21,length(fwidth(groundXZ))));
       float aa=fwidth(cellEdge);
       float rim=(1.-smoothstep(.017,.023+aa,cellEdge))*(1.-smoothstep(.13,.40,aa));
       diffuseColor.rgb*=1.+.18*patches+.095*detail-.135*rim*cellShow*gridStrength;`,
      );
  };
  const terrain = hexTerrain(core.Tiles(), soil, groundColor, core.HexRadius());
  scene.add(terrain.mesh);
  // Beyond the playable hexes, continue the same banks and hills at a coarser spacing.
  // These distant triangles are scenery only and stay out of the movement and picking grids.
  const horizonVertices = [], horizonColors = [], horizonFaces = [];
  const sideSteps = 64, ringSize = 4 * sideSteps, firstWater = banks.length;
  const extents = [span / 2 - 1.5, span / 2, 54, 64, 78, 96, 120];
  for (const [ring, extent] of extents.entries()) {
    for (let side = 0; side < 4; side++) for (let i = 0; i < sideSteps; i++) {
      const along = extent * (2 * i / sideSteps - 1);
      const px = [along, extent, -along, -extent][side];
      const pz = [-extent, along, extent, -along][side];
      const bank = core.Bank(px, pz);
      const y = core.Height(px, pz) - (ring === 0 ? .40 : .035);
      horizonVertices.push(px, y, pz);
      const tint = groundColor(px, pz, bank);
      horizonColors.push(tint.r, tint.g, tint.b);
      positions.push(px, -pz, 0);
      bed.push(y);
      banks.push(bank);
      if (!ring) continue;
      const corner = side * sideSteps + i, next = (corner + 1) % ringSize;
      const inner = (ring - 1) * ringSize, outer = ring * ringSize;
      const quad = [inner + corner, inner + next, outer + corner, inner + next, outer + next, outer + corner];
      horizonFaces.push(...quad);
      if (ring >= 2) for (const vertex of quad) indices.push(firstWater + vertex);
    }
  }
  const horizonGeo = new T.BufferGeometry();
  horizonGeo.setAttribute('position', new T.Float32BufferAttribute(horizonVertices, 3));
  horizonGeo.setAttribute('color', new T.Float32BufferAttribute(horizonColors, 3));
  horizonGeo.setAttribute('hexEdge', new T.BufferAttribute(new Float32Array(banks.length - firstWater).fill(1), 1));
  horizonGeo.setAttribute('hexShow', new T.BufferAttribute(new Float32Array(banks.length - firstWater), 1));
  horizonGeo.setIndex(horizonFaces);
  horizonGeo.computeVertexNormals();
  scene.add(new T.Mesh(horizonGeo, soil));
  const waterGeo = new T.BufferGeometry();
  waterGeo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  waterGeo.setAttribute('bank', new T.Float32BufferAttribute(banks, 1));
  waterGeo.setAttribute('bed', new T.Float32BufferAttribute(bed, 1));
  // The water shader discards dry land. Avoid submitting those triangles in the first place.
  const wet = [];
  for (let i = 0; i < indices.length; i += 3) {
    const a = indices[i],
      b = indices[i + 1],
      c = indices[i + 2];
    if (Math.min(banks[a], banks[b], banks[c]) <= riverMask + 0.01) wet.push(a, b, c);
  }
  waterGeo.setIndex(wet);
  const water = new Reflector(waterGeo, {
    textureWidth: softwareRenderer ? 160 : 448,
    textureHeight: softwareRenderer ? 120 : 336,
    multisample: 0,
    clipBias: 0.002,
    shader: {
      uniforms: {
        ...T.UniformsLib.fog,
        t: { value: 0 },
        dusk: { value: 0 },
        riverLamps: { value: null },
        lampTint: { value: new T.Color(pigment('GlowAmber')) },
        ...Object.fromEntries(
          ['deepWater', 'flowWater', 'bankWater', 'reflectionTint', 'wave'].map((name) => [
            name,
            { value: new T.Color(environment[name]) },
          ]),
        ),
        foam: { value: new T.Color(pigment('Foam')) },
        swimmer: { value: new T.Vector4() },
        splash: { value: new T.Vector4(0, 0, 5, 0) },
        ...wadingUniforms(),
        color: { value: null },
        tDiffuse: { value: null },
        textureMatrix: { value: null },
      },
      vertexShader: riverVertex,
      fragmentShader: riverFragment,
    },
  });
  water.material.uniforms.riverLamps.value = riverLamps;
  water.rotation.x = -Math.PI / 2;
  water.material.fog = true;
  water.material.transparent = true;
  water.material.depthWrite = false;
  water.renderOrder = 1;
  if (softwareRenderer) {
    const reflect = water.onBeforeRender.bind(water);
    let frame = 0;
    water.onBeforeRender = (...args) => {
      if (frame++ % 3 === 0) reflect(...args);
    };
  }
  scene.add(water);
  return { terrain, water, road, gridStrength };
}
// Flat stones bed into the walking surface. Taller, moss-capped layers rise beyond the upriver bend.
function addStonework(scene, core) {
  const points = [],
    colors = [];
  const random = core.Dressing(55904, 3600);
  let cursor = 0;
  const rnd = () => random[cursor++ % random.length];
  const put = (a, b, c, tint) => {
    points.push(...a, ...b, ...c);
    for (let i = 0; i < 3; i++) colors.push(tint.r, tint.g, tint.b);
  };
  function slab(x, z, rx, rz, yaw, depth, ledge) {
    const base = core.Height(x, z),
      height = ledge ? depth : 0.047 + rnd() * 0.025;
    const sides = ledge ? 6 : 5 + Math.floor(rnd() * 3),
      top = [],
      foot = [],
      lip = [];
    const tint = new T.Color(pigment(ledge ? 'Moss' : 'SandstoneDeep')).lerp(
      new T.Color(pigment(ledge ? 'LeafShade' : 'Cobble')),
      rnd(),
    );
    const rock = new T.Color(pigment(ledge ? 'Schist' : 'Cobble'));
    for (let i = 0; i < sides; i++) {
      const a = (TAU * i) / sides,
        r = 0.81 + rnd() * 0.29;
      const dx = Math.cos(a) * rx * r,
        dz = Math.sin(a) * rz * r;
      const px = x + dx * Math.cos(yaw) - dz * Math.sin(yaw),
        pz = z + dx * Math.sin(yaw) + dz * Math.cos(yaw);
      const y = ledge ? base + height + dx * 0.046 + dz * 0.034 : core.Height(px, pz) + height;
      top.push([px, y, pz]);
      lip.push([x + (px - x) * 1.05, y - height * 0.23, z + (pz - z) * 1.05]);
      foot.push([
        x + (px - x) * (ledge ? 1.32 : 1.08),
        ledge ? Math.min(core.Height(px, pz) - 0.22, y - height) : y - 0.16,
        z + (pz - z) * (ledge ? 1.32 : 1.08),
      ]);
    }
    for (let i = 0; i < sides; i++) {
      const j = (i + 1) % sides;
      const crown = tint.clone().multiplyScalar(0.96 + 0.035 * Math.cos((TAU * i) / sides));
      put([x, base + height + (ledge ? 0 : 0.016), z], top[j], top[i], crown);
      put(top[i], top[j], lip[i], tint);
      put(top[j], lip[j], lip[i], tint);
      const face = rock.clone().multiplyScalar(0.8 + rnd() * 0.24);
      put(lip[i], lip[j], foot[i], face);
      put(lip[j], foot[j], foot[i], face);
    }
  }
  // Irregular, staggered pairs leave some bare road between stones approaching each abutment.
  for (const [start, end] of [
    [-16, -3.05],
    [6.55, 13.3],
  ]) {
    for (let x = start; x < end; x += 0.74 + rnd() * 0.24) {
      const center = 0.45 * Math.sin(x * 0.57) + 0.55;
      for (const offset of [-0.38, 0.31]) {
        if (rnd() < 0.23) continue;
        const px = x + rnd() * 0.16,
          pz = center + offset + (rnd() - 0.5) * 0.21;
        if (core.Bank(px, pz) > 1.05)
          slab(px, pz, 0.36 + rnd() * 0.2, 0.24 + rnd() * 0.13, (rnd() - 0.5) * 0.65, 0.06, false);
      }
    }
  }
  for (const [x, z, size] of [
    [-7.5, -17, 2.2],
    [-12, -21, 3.1],
    [-4, -23, 2.6],
    [6, -19, 2.6],
    [10, -24, 3.4],
    [14, -20, 2.45],
    [22, -17, 3.3],
  ]) {
    slab(x, z, size * 1.6, size, 0.25, size * 0.49, true);
    slab(x - size * 0.61, z - size * 0.16, size * 0.77, size * 0.94, 0.36, size * 0.84, true);
    slab(x + size * 1.06, z + size * 0.2, size * 0.84, size * 0.65, -0.22, size * 0.3, true);
  }
  const geo = new T.BufferGeometry();
  geo.setAttribute('position', new T.Float32BufferAttribute(points, 3));
  geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geo.computeVertexNormals();
  const stone = dressSurface(
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.91,
      userData: { swatch: 'Schist' },
    }),
  );
  const mesh = new T.Mesh(geo, stone);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  scene.add(mesh);
}
// Two ochre woven bands and a forked fly identify the ferry from either shore.
function ferryPennant() {
  const positions = [],
    colors = [];
  const bands = [
    [0, 'Cloak'],
    [0.13, 'Rope'],
    [0.16, 'Cloak'],
    [0.2, 'Ochre'],
    [0.28, 'Cloak'],
    [0.48, 'Cloak'],
    [0.72, 'Cloak'],
    [1, 'Cloak'],
  ];
  const vertex = (u, v, tint) => {
    const fork = u ** 5 * (1 - Math.abs(v * 2 - 1)) * 0.17;
    positions.push(u * 0.86 - fork, v * 0.4 - 0.2 - 0.055 * u, 0.1 * Math.sin(u * 6.7) * u);
    colors.push(tint.r, tint.g, tint.b);
  };
  for (let i = 1; i < bands.length; i++) {
    const [left, name] = bands[i - 1],
      right = bands[i][0],
      tint = new T.Color(pigment(name));
    for (const v of [0, 0.5]) {
      vertex(left, v, tint);
      vertex(right, v, tint);
      vertex(right, v + 0.5, tint);
      vertex(left, v, tint);
      vertex(right, v + 0.5, tint);
      vertex(left, v + 0.5, tint);
    }
  }
  const cloth = new T.BufferGeometry();
  cloth.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  cloth.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  cloth.computeVertexNormals();
  const flag = new T.Mesh(
    cloth,
    new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 0.94,
      side: T.DoubleSide,
    }),
  );
  flag.castShadow = flag.receiveShadow = true;
  return flag;
}
function grass(scene, core, road, hasClearance) {
  const random = core.Dressing(5331, 24000);
  let cursor = 0;
  const rnd = () => random[cursor++ % random.length];
  const verts = [],
    cols = [],
    tips = [],
    normals = [],
    tones = ['Grass', 'LeafShade', 'Herb', 'Moss'].map((name) => new T.Color(pigment(name)));
  for (let i = 0; i < 1650; i++) {
    const x = (rnd() - 0.5) * 58,
      z = (rnd() - 0.5) * 48,
      bank = core.Bank(x, z);
    if (bank < 0.98 || road(x, z) < 1.58 || !hasClearance(x, z, 0.19))
      continue;
    const y = core.Height(x, z) + 0.012,
      tone = tones[i % 4];
    for (let j = 0; j < 5; j++) {
      const a = j * 2.4 + i,
        h = 0.12 + rnd() * 0.2;
      const bx = x + Math.sin(a) * 0.17,
        bz = z + Math.cos(a) * 0.17;
      const dx = 0.041 * Math.cos(a),
        dz = 0.041 * Math.sin(a);
      const bendX = 0.11 * Math.sin(a),
        bendZ = 0.11 * Math.cos(a);
      const vertex = (px, py, pz, tip, shade) => {
        verts.push(px, py, pz);
        normals.push(0.24 * Math.sin(a), 0.97, 0.24 * Math.cos(a));
        cols.push(tone.r * shade, tone.g * shade, tone.b * shade);
        tips.push(tip);
      };
      vertex(bx - dx, y, bz - dz, 0, 0.48);
      vertex(bx + dx, y, bz + dz, 0, 0.48);
      vertex(bx + dx * 0.5 + bendX * 0.28, y + h * 0.66, bz + dz * 0.5 + bendZ * 0.28, 0.55, 0.8);
      vertex(bx - dx, y, bz - dz, 0, 0.48);
      vertex(bx + dx * 0.5 + bendX * 0.28, y + h * 0.66, bz + dz * 0.5 + bendZ * 0.28, 0.55, 0.8);
      vertex(bx + bendX, y + h, bz + bendZ, 1, 0.93);
    }
  }
  const g = new T.BufferGeometry();
  g.setAttribute('position', new T.Float32BufferAttribute(verts, 3));
  g.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  g.setAttribute('tip', new T.Float32BufferAttribute(tips, 1));
  g.setAttribute('normal', new T.Float32BufferAttribute(normals, 3));
  const m = new T.Mesh(g, new T.MeshLambertMaterial({ vertexColors: true, side: T.DoubleSide }));
  m.receiveShadow = true;
  const wind = { value: 0 };
  const windStrength = { value: 1 };
  const heroFoot = { value: new T.Vector4(0, -99, 0, 0) };
  m.material.onBeforeCompile = (shader) => {
    // Both sides of a thin leaf receive the sky above and the same canopy shadow, plus Witcher 3 golden tip sheen.
    shader.fragmentShader =
      'varying float vGrassTip;\n' +
      shader.fragmentShader
        .replace(
          '#include <normal_fragment_begin>',
          '#include <normal_fragment_begin>\nnormal *= faceDirection;',
        )
        .replace(
          '#include <color_fragment>',
          '#include <color_fragment>\ndiffuseColor.rgb += vec3(0.075, 0.062, 0.024) * (vGrassTip * vGrassTip);',
        );
    shader.uniforms.wind = wind;
    shader.uniforms.windStrength = windStrength;
    shader.uniforms.heroFoot = heroFoot;
    shader.vertexShader =
      'uniform float wind; uniform float windStrength; uniform vec4 heroFoot; attribute float tip; varying float vGrassTip;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         vGrassTip = tip;
         // Witcher 3 Remastered traveling wind-gust wave (study C11) layered over gentle valley breeze.
         float gust = 0.65 + 0.55 * sin(wind * 0.52 - position.x * 0.16 + position.z * 0.11);
         float sway = sin(wind * 1.05 + position.x * 0.43 + position.z * 0.32);
         transformed.x += tip * 0.068 * windStrength * sway * gust;
         transformed.z += tip * 0.028 * windStrength * cos(wind * 0.85 + position.z * 0.37) * gust;
         if (heroFoot.w > 0.0) {
           vec2 footDelta = position.xz - heroFoot.xz;
           float footDist = length(footDelta);
           float trample = (1.0 - smoothstep(0.14, 0.88, footDist)) * tip * heroFoot.w;
           vec2 pushDir = footDist > 0.001 ? footDelta / footDist : vec2(1.0, 0.0);
           transformed.xz += pushDir * trample * 0.24;
           transformed.y -= trample * 0.075;
         }`,
      );
  };
  scene.add(m);
  return { wind, windStrength, heroFoot };
}

// Canon Traveler Wayfarer details (sanctuary teal-slate shoulder cowl clasp & brass-caged cyan spring-vial).
function addTravelerWayfarerKit(hero) {
  const kit = new T.Group();
  kit.name = 'Traveler wayfarer kit';
  box(kit, 'Cloak', 0, 1.29, -.01, .39, .085, .27);
  for (const side of [-1, 1])
    box(kit, 'Bronze', side * .065, 1.28, .135, .034, .034, .018);
  // Corked brass-caged pale-cyan catchment spring-water vial clipped at the right belt hip.
  box(kit, 'Brass', .18, .85, .10, .052, .092, .052);
  box(kit, 'GlowCyan', .18, .845, .10, .038, .068, .038);
  hero.add(kit);
}
export class ValeScene {
  constructor(canvas, core, models) {
    this.core = core;
    this.models = models;
    this.canvas = canvas;
    this.t = 0;
    this.zoom = 1;
    this.bearing = 0.48;
    this.cameraBearing = this.bearing;
    this.tilt = 0.65;
    this.cameraTilt = 0.51;
    this.sites = [];
    this.residents = new Map();
    this.residentProxies = new Map();
    this.siteWorld = [];
    this.pickables = [];
    this.townSites = new Map();
    this.rooms = new Map();
    this.roomId = -1;
    this.loot = new Map();
    const r = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: true,
      alpha: false,
      powerPreference: 'high-performance',
    }));
    const gl = r.getContext();
    const gpuInfo = gl.getExtension('WEBGL_debug_renderer_info');
    const rendererName = gpuInfo
      ? gl.getParameter(gpuInfo.UNMASKED_RENDERER_WEBGL)
      : gl.getParameter(gl.RENDERER);
    this.softwareRenderer = /swiftshader|llvmpipe|softpipe|software rasterizer|lavapipe/i.test(
      rendererName,
    );
    r.shadowMap.enabled = true;
    r.shadowMap.autoUpdate = !this.softwareRenderer;
    this.shadowFrame = 0;
    r.shadowMap.type = T.PCFShadowMap;
    const scene = (this.scene = new T.Scene());
    this.doors = JSON.parse(core.Doors());
    for (const door of this.doors) {
      const marker = new T.Mesh(new T.BoxGeometry(1.05, 1.85, .63));
      marker.position.set(door.x, core.Height(door.x, door.z) + 1.16, door.z + .17);
      marker.visible = false;
      marker.userData.doorId = door.id;
      scene.add(marker);
      door.marker = marker;
    }
    scene.background = new T.Color(environment.sky);
    scene.fog = new T.Fog(environment.mist, 0, 126);
    this.atmosphere = daylight(scene, r);
    this.bellNight = false;
    this.bellNightBlend = 0;
    this.lastSolarKey = '';
    this.pennants = [];
    this.stationFires = [];
    this.smokeOrigins = [];
    this.ovenFire = null;
    this.shake = 0;
    this.hitPause = 0;
    this.footStride = 0;
    this.lastHeroPos = null;
    this.heroSlope = 0;
    this._heroLook = { x: 0, y: 0, z: 0 };
    this._heroExtras = {};
    this._guardLook = { x: 0, y: 0, z: 0 };
    this._guardExtras = {};
    const { sun } = this.atmosphere;
    sun.castShadow = true;
    const shadowSize = this.softwareRenderer ? 512 : 2048;
    sun.shadow.mapSize.set(shadowSize, shadowSize);
    Object.assign(sun.shadow.camera, { left: -32, right: 32, top: 30, bottom: -30, far: 105 });
    sun.shadow.normalBias = 0.036;
    sun.shadow.bias = -0.00028;
    this.lighting = new PracticalLights(scene, this.softwareRenderer);
    const { terrain, water, road, gridStrength } = landscape(core, scene, this.softwareRenderer, this.lighting.waterGlow);
    addStonework(scene, core);
    const layout = JSON.parse(core.Scenery());
    this.world = new WorldView(scene, core, models, terrain, layout);
    this.gridStrength = gridStrength;
    this.water = water;
    const decor = new T.Group();
    scene.add(decor);
    const set = (slot, x, z, scale = 1, yaw = 0, group = decor, variant = 0) => {
      const o = makeTownDressing(slot) ?? models.make(slot, { variant });
      o.position.set(x, core.Height(x, z), z);
      o.rotation.y = yaw;
      o.scale.setScalar(scale);
      group.add(o);
      return o;
    };
    const clearings = [];
    const reserve = (x, z, radius) => clearings.push({ x, z, radius });
    const hasClearance = (x, z, gap) =>
      clearings.every((site) => (site.x - x) ** 2 + (site.z - z) ** 2 >= (site.radius + gap) ** 2);
    this.pickOccluders = [];
    for (const { slot, x, z, scale, yaw, clearance, groundRadius } of layout) {
      const building = buildingSlots.has(slot);
      const dynamicStation = animatedStations.has(slot);
      const object = set(slot, x, z, scale, yaw, building || dynamicStation ? scene : decor);
      if (building) this.pickOccluders.push(object);
      const footprint = groundRadius || clearance * 0.85;
      reserve(x, z, footprint);
      settleScenery(object, core, footprint);
      if (building) fitMasonryFooting(object, core);
      if (dynamicStation) batch(object);
      if (building || slot === 'sign' || litStations.has(slot)) this.lighting.add(object);
      if (object.userData.ovenFireGroup) this.ovenFire = object.userData.ovenFireGroup;
      if (dynamicStation) {
        object.traverse((child) => {
          if (child.userData.lightKind === 'fire') this.stationFires.push(child);
        });
        object.updateWorldMatrix(true, false);
        if (object.userData.smokeOrigin) {
          const origin = V(...object.userData.smokeOrigin).applyMatrix4(object.matrixWorld);
          this.smokeOrigins.push({ pos: origin, scale: 0.17, active: () => !this.ovenFire || this.ovenFire.visible });
        } else if (slot === 'camp-hearth') {
          this.smokeOrigins.push({
            pos: V(object.position.x, object.position.y + 0.44, object.position.z),
            scale: 0.12,
            active: () => true,
          });
        }
      }
    }
    for (const { slot, x, z } of JSON.parse(core.World()).nodes) {
      reserve(x, z, nodeGroundCover[slot] ?? 0.45);
    }
    this.river = new RiverLife(scene, core, models, water);
    this.skiff = set('skiff', skiffMooring.x, skiffMooring.z, 1.1, skiffMooring.yaw, scene);
    this.lighting.add(this.skiff, 'skiff');
    if (this.skiff.userData.source === 'placeholder') batch(this.skiff);
    const paddock = core.PaddockFence();
    let previousPost;
    for (let i = 0; i < paddock.length; i += 2) {
      const x = paddock[i], z = paddock[i + 1], y = core.Height(x, z);
      reserve(x, z, 0.24);
      box(decor, 'Wood', x, y + 0.43, z, 0.13, 0.86, 0.14);
      const joint = [x, y + 0.59, z];
      if (previousPost) {
        beam(decor, 'WoodLight', previousPost, joint, 0.085);
        reserve((previousPost[0] + x) / 2, (previousPost[2] + z) / 2, 0.24);
      }
      previousPost = joint;
    }
    // The ferry flag and mooring bollards make the landing visible from both banks.
    for (const [x, z] of [
      [-3.35, -1.6],
      [6.34, 1.56],
    ]) {
      const y = core.Height(x, z);
      reserve(x, z, 0.36);
      beam(decor, 'Wood', [x, y, z], [x, y + 3.3, z], 0.115);
      beam(decor, 'WoodDark', [x, y + 2.5, z], [x - 0.42, y + 2.5, z], 0.065);
      this.lighting.add(lantern(decor, x - 0.41, y + 2.24, z, 0.92), 'post');
      const flag = ferryPennant();
      flag.position.set(x + 0.047, y + 2.97, z);
      scene.add(flag);
      this.pennants.push({ mesh: flag, phase: x * 0.7 });
    }
    const makeSite = (i, key) => {
      const [x, z] = core.Site(i);
      const town = makeTownSite(i) ?? makeCampaignSite(i, models);
      reserve(x, z, town?.radius ?? siteMarkerRadius[i]);
      const elevation = Math.max(core.Height(x, z), town?.floor ?? -Infinity);
      this.siteWorld[i] = V(x, elevation, z);
      let obj;
      if (key === 'bridgeBroken') {
        obj = models.make(key);
        obj.position.set(1.7, 0.27, 0);
        scene.add(obj);
        this.broken = obj;
        this.fixed = models.make('bridgeBuilt');
        this.fixed.position.copy(obj.position);
        this.fixed.visible = false;
        scene.add(this.fixed);
        const proxy = new T.Mesh(new T.BoxGeometry(8.9, 0.68, 1.9));
        proxy.visible = false;
        proxy.position.set(1.7, 0.65, 0);
        proxy.userData.site = i;
        scene.add(proxy);
        this.pickables.push(proxy);
      } else {
        if (town) {
          obj = town.object;
          obj.position.copy(this.siteWorld[i]);
          if (town.actor) {
            const at = town.actor.position;
            at.y = core.Height(x + at.x, z + at.z) - elevation;
            town.actor.userData.baseYaw = town.actor.rotation.y;
            addContactShadow(town.actor, 0.36);
          }
          if (town.floor !== undefined) obj.visible = false;
          scene.add(obj);
          for (const group of town.batches) batch(group);
          if (town.lamp) this.lighting.add(town.lamp, 'post');
          this.townSites.set(i, town);
        } else if (key === 'ferryman' || key === 'reeve') {
          obj = models.make(key, { animated: true });
          obj.position.set(x, core.Height(x, z), z);
          obj.rotation.y = key === 'ferryman' ? 0.75 : -0.28;
          if (key === 'ferryman') obj.scale.multiplyScalar(1.1);
          addContactShadow(obj, 0.38);
          scene.add(obj);
          this.residents.set(i, obj);
        } else {
          obj = set(key, x, z, 1, 0, scene);
          if (key === 'bell') fitMasonryFooting(obj, core);
        }
        const bounds = town?.bounds ?? (i === 4 ? [2, 3.7, 2.1] : [2.3, 1.9, 2.1]);
        const proxy = new T.Mesh(new T.BoxGeometry(...bounds));
        proxy.position.set(x, elevation + (town ? bounds[1] * .5 : i === 4 ? 1.75 : .77), z);
        proxy.visible = false;
        proxy.userData.site = i;
        scene.add(proxy);
        this.pickables.push(proxy);
        if (this.residents.has(i)) this.residentProxies.set(i, proxy);
      }
      if (obj.userData.source === 'placeholder') batch(obj);
      if (key === 'bridgeBroken') batch(this.fixed);
      this.sites[i] = obj;
    };
    const originalSites = ['timber', 'rush', 'bench', 'bridgeBroken', 'bell', 'ferryman', 'reeve'];
    const count = core.SiteCount();
    for (let i = 0; i < count; i++) makeSite(i, originalSites[i]);
    const petals = new T.IcosahedronGeometry(1, 0),
      flowerRng = core.Dressing(713, 840);
    for (let i = 0; i < 34; i++) {
      const cx = flowerRng[i * 3] * 32 - 16,
        cz = flowerRng[i * 3 + 1] * 21 - 10;
      if (core.Bank(cx, cz) < 1.15 || road(cx, cz) < 1.8 || !hasClearance(cx, cz, 0.56)) continue;
      reserve(cx, cz, 0.52);
      for (let k = 0; k < 7; k++) {
        const a = flowerRng[110 + i * 7 + k] * TAU,
          x = cx + Math.cos(a) * k * 0.075,
          z = cz + Math.sin(a) * k * 0.075;
        part(
          decor,
          petals,
          i % 3 ? 'FlowerYellow' : 'FlowerViolet',
          x,
          core.Height(x, z) + 0.17,
          z,
          0.071,
          0.058,
          0.073,
        );
      }
    }
    batch(decor);
    reserve(REALM_STATIONS['sea-wharf'].x, REALM_STATIONS['sea-wharf'].z, 1.35);
    reserve(REALM_STATIONS['sky-mast'].x, REALM_STATIONS['sky-mast'].z, 1.35);
    reserve(REALM_STATIONS['realm-envoy'].x, REALM_STATIONS['realm-envoy'].z, 1.55);
    const grassField = grass(scene, core, road, hasClearance);
    this.wind = grassField.wind;
    this.windStrength = grassField.windStrength;
    this.grassFoot = grassField.heroFoot;
    this.realmAtmosphere = null;
    this.vessels = new WorldVessels(scene, core, models, this.softwareRenderer);
    if (this.vessels.wharf) this.lighting.add(this.vessels.wharf.group, 'post');
    if (this.vessels.mast) this.lighting.add(this.vessels.mast.group, 'post');
    if (this.vessels.outpost?.actor) addContactShadow(this.vessels.outpost.actor, 0.38);
    this.wildlife = new ValeWildlife(scene, core, { clearings, reduced: this.river.reduced });
    this.livingCast = new LivingCast(scene, core, models, this.residents.values());
    if (this.vessels.outpost?.actor) {
      this.livingCast.addStaticBody(this.vessels.outpost.actor.position, 0.42, () => true);
    }
    for (const town of this.townSites.values()) {
      if (!town.actor) continue;
      const worldPos = V(
        town.object.position.x + town.actor.position.x,
        town.object.position.y + town.actor.position.y,
        town.object.position.z + town.actor.position.z,
      );
      this.livingCast.addStaticBody(worldPos, 0.34, () => town.object.visible);
    }
    const puffGeo = new T.IcosahedronGeometry(1, 0);
    const puffMat = new T.MeshLambertMaterial({
      color: '#e6e0d4',
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.smokePuffs = [];
    for (let s = 0; s < this.smokeOrigins.length; s++) {
      for (let i = 0; i < 5; i++) {
        const mesh = new T.Mesh(puffGeo, puffMat.clone());
        mesh.visible = false;
        scene.add(mesh);
        this.smokePuffs.push({ mesh, source: this.smokeOrigins[s], offset: i / 5, sway: s * 2.1 + i * 1.4 });
      }
    }
    const dustMat = new T.MeshLambertMaterial({
      color: pigment('Soil'),
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.footDust = Array.from({ length: 8 }, () => {
      const mesh = new T.Mesh(puffGeo, dustMat.clone());
      mesh.visible = false;
      scene.add(mesh);
      return { mesh, age: 1, duration: 0.42, vx: 0, vy: 0, vz: 0 };
    });
    this.dustCursor = 0;
    const moteGeo = new T.OctahedronGeometry(0.036, 0);
    const moteMat = new T.MeshBasicMaterial({
      color: pigment('GlowAmber'),
      transparent: true,
      opacity: 0.55,
      depthWrite: false,
      toneMapped: false,
    });
    this.ambientMotes = Array.from({ length: 18 }, (_, i) => {
      const mesh = new T.Mesh(moteGeo, moteMat.clone());
      mesh.visible = false;
      scene.add(mesh);
      const angle = i * 2.39996;
      const dist = 2.4 + (i % 6) * 2.1;
      return {
        mesh,
        ox: Math.cos(angle) * dist,
        oz: Math.sin(angle) * dist,
        oy: 0.55 + (i % 5) * 0.42,
        phase: i * 1.37,
      };
    });
    this.hero = models.make('traveler', { animated: true });
    addTravelerWayfarerKit(this.hero);
    addContactShadow(this.hero, 0.40);
    this.gatherTool = new GatherTool(this.hero, models);
    this.torch = new HandheldTorch(scene, this.hero, this.river.reduced, this.softwareRenderer);
    this.wading = new Wading(scene, core, this.hero, water, this.river.reduced);
    this.guard = models.make('guard', { animated: true });
    this.guard.scale.multiplyScalar(1.06);
    addContactShadow(this.guard, 0.44);
    this.livingCast.addStaticBody(this.guard.position, 0.42, () => !this.guard.userData.released && !!this.guard.userData.alive);
    scene.add(this.hero, this.guard);
    this.combatEffects = new CombatEffects(scene, this.river.reduced);
    this.castUntil = 0;
    this.guardPick = new T.Mesh(new T.SphereGeometry(1.1, 8, 6));
    this.guardPick.visible = false;
    this.guardPick.userData.guard = true;
    scene.add(this.guardPick);
    const groundAt = (x, z) => this.core.Height(x, z);
    this.hoverMark = makeTargetMark(scene, groundAt, focusTones.hover, false);
    this.selectedMark = makeTargetMark(scene, groundAt, focusTones.selected, true);
    this.nearbyMark = makeTargetMark(scene, groundAt, focusTones.nearby, false);
    this.nearbyMark.setOpacity(.52);
    this.objectHighlight = makeObjectHighlight(focusTones);
    this.destinationMark = makeTargetMark(scene, groundAt, environment.paper, false);
    this.combatArea = new T.LineSegments(new T.BufferGeometry(), new T.LineBasicMaterial({
      color: pigment('Foam'), transparent: true, opacity: 0.36, depthWrite: false,
    }));
    this.combatArea.visible = false;
    this.combatArea.renderOrder = 2;
    scene.add(this.combatArea);
    this.marker = makeObjectiveChevron(scene, environment.gold);
    this.warning = new T.Mesh(
      new T.RingGeometry(1.46, 1.61, 48),
      new T.MeshBasicMaterial({
        color: environment.danger,
        side: T.DoubleSide,
        transparent: true,
        opacity: 0.8,
      }),
    );
    this.warning.rotation.x = -Math.PI / 2;
    scene.add(this.warning);
    this.camera = new T.PerspectiveCamera(46, 1, 0.12, 150);
    this.target = V(-0.25, 1.1, 1.45);
    this.ray = new T.Raycaster();
    this._drawBuf = new T.Vector2();
    this._heroCam = new T.Vector3();
    this._heroClip = new T.Vector3();
    this.waterPlane = new T.Plane(V(0, 1, 0));
    this.waterPoint = V();
    this.steeringPlane = new T.Plane(V(0, 1, 0));
    this.steeringPoint = V();
    this.bedRay = new T.Raycaster(V(), V(0, -1, 0));
    this.point = new T.Vector2();
    this.resize();
    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(canvas);
    this.cameraPose(0, false);
  }
  resize() {
    const w = this.canvas.clientWidth || innerWidth,
      h = this.canvas.clientHeight || innerHeight;
    const pixelRatio = this.softwareRenderer ? Math.min(1, Math.sqrt(170000 / (w * h))) : 1.6;
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, pixelRatio));
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
  }
  arrive(state) {
    this.clearDestination();
    this.clearCombatEffects();
    this.hero.position.set(state.x, state.ground, state.z);
    this.wading.reset(state);
    this.target.set(state.x, state.ground + 0.72, state.z);
    this.hero.rotation.y = state.facing;
    this.hero.rotation.z = 0;
    this.cameraRadius = undefined;
    this.cameraBearing = this.bearing;
    this.cameraTilt = this.tilt;
    this.cameraPose(0, true);
  }
  syncRoom(state, playing) {
    const room = playing ? state.room : -1;
    if (room === this.roomId) return;
    if (room >= 0) {
      this.outsideCamera ??= { bearing: this.bearing, tilt: this.tilt, zoom: this.zoom };
      this.bearing = .44;
      this.tilt = .92;
      this.zoom = 1;
      if (!this.rooms.has(room)) this.rooms.set(room, new InteriorView(room, batch));
      this.interior = this.rooms.get(room);
      this.interior.scene.add(this.hero);
    } else {
      this.interior = null;
      this.scene.add(this.hero);
      Object.assign(this, this.outsideCamera);
      this.outsideCamera = null;
    }
    this.roomId = room;
    this.arrive(state);
  }
  setZoom(value) {
    this.zoom = T.MathUtils.clamp(value, .70, this.interior ? 1.55 : 2.50);
  }
  cameraPose(dt, playing, encounter) {
    const widthAdjust = this.camera.aspect < 1 ? 1.27 : 1;
    const speaking = playing && this.dialogueFocus;
    const fighting = playing && encounter?.phase === 'active';
    const opponent = this.combatOpponent(encounter);
    const separation = fighting ? opponent.position.distanceTo(this.hero.position) : 0;
    let range = playing ? 14.4 : 18.8;
    if (this.interior) range = 8.8;
    if (speaking) range = 9.4;
    if (fighting) range = Math.max(12.6, separation * (this.camera.aspect < 1 ? 2.55 : 2));
    // At survey distance, pitch toward the map without adding a second zoom from camera height.
    const overview = playing && !this.interior ? T.MathUtils.smoothstep(this.zoom, 1.35, 2.50) : 0;
    const baseTilt = fighting ? Math.max(this.tilt, .78) : playing ? this.tilt : .51;
    const desiredTilt = Math.max(baseTilt, .34 + 1.20 * overview);
    const distance = range * this.zoom * widthAdjust * Math.hypot(1, baseTilt) / Math.hypot(1, desiredTilt);
    this.cameraRadius ??= distance;
    this.cameraRadius += (distance - this.cameraRadius) * (1 - Math.exp(-10 * dt));
    this.cameraTilt += (desiredTilt - this.cameraTilt) * (1 - Math.exp(-14 * dt));
    const rotation = this.bearing - this.cameraBearing;
    this.cameraBearing +=
      Math.atan2(Math.sin(rotation), Math.cos(rotation)) * (1 - Math.exp(-18 * dt));
    const goal = playing
      ? V(this.hero.position.x, this.hero.position.y + 0.72, this.hero.position.z)
      : V(-0.25, 1.1, 1.45);
    if (this.interior) goal.set(goal.x * .34, .54, goal.z * .34 - .14);
    if (speaking) goal.lerp(this.dialogueFocus.position.clone().add(V(0, 1.04, 0)), 0.55);
    else if (fighting) goal.lerp(opponent.position.clone().add(V(0, 0.85, 0)), this.camera.aspect < 1 ? .5 : .35);
    const follow = 1 - Math.exp(-5 * dt);
    // Let the travel camera glide across hex elevation seams without slowing horizontal tracking.
    this.target.x += (goal.x - this.target.x) * follow;
    this.target.z += (goal.z - this.target.z) * follow;
    this.target.y += (goal.y - this.target.y) * (1 - Math.exp(-(speaking || fighting ? 5 : 3.8) * dt));
    const radius = this.cameraRadius;
    this.camera.position
      .copy(this.target)
      .add(
        V(
          Math.sin(this.cameraBearing) * radius,
          radius * this.cameraTilt,
          Math.cos(this.cameraBearing) * radius,
        ),
      );
    if (this.shake > 0.002 && !this.river.reduced.matches) {
      const s = this.shake;
      this.camera.position.x += Math.sin(this.t * 68) * s;
      this.camera.position.y += Math.cos(this.t * 53) * s * 0.65;
      this.shake *= Math.exp(-18 * dt);
    } else {
      this.shake = 0;
    }
    const ordinaryDistance = 14.4 * widthAdjust * Math.hypot(1, baseTilt);
    const pullback = Math.max(0, this.camera.position.distanceTo(this.target) - ordinaryDistance);
    this.scene.fog.near = pullback;
    this.scene.fog.far = Math.min(this.camera.far, pullback + 126);
    if (this.atmosphere.skyDome) this.atmosphere.skyDome.position.copy(this.camera.position);
    this.camera.lookAt(this.target);
    this.camera.updateMatrixWorld();
    if (playing && !this.interior) {
      this._heroCam.set(this.hero.position.x, this.hero.position.y + 0.92, this.hero.position.z);
      this._heroClip.copy(this._heroCam).project(this.camera);
      this._heroCam.applyMatrix4(this.camera.matrixWorldInverse);
      const heroDepth = -this._heroCam.z;
      this.renderer.getDrawingBufferSize(this._drawBuf);
      const px = (this._heroClip.x * 0.5 + 0.5) * this._drawBuf.x;
      const py = (this._heroClip.y * 0.5 + 0.5) * this._drawBuf.y;
      const radiusPx = heroDepth > 1.8 ? Math.min(this._drawBuf.x, this._drawBuf.y) * 0.125 : 0;
      heroOcclude.value.set(px, py, Math.max(0.5, heroDepth - 0.85), radiusPx);
    } else {
      heroOcclude.value.set(0, 0, 0, 0);
    }
  }
  pick(clientX, clientY) {
    this.pointerRay(clientX, clientY);
    if (this.interior) return this.interior.pick(this.ray);
    const ground = this.world.groundHit(this.ray);
    const meshes = [], targets = new Map();
    const activeGuard = this.guard.visible && this.guard.userData.alive && !this.guard.userData.released;
    for (const [site, object] of this.sites.entries()) {
      if (this.townSites.get(site)?.floor !== undefined && !object.visible) continue;
      visibleMeshes(site === 3 && this.fixed.visible ? this.fixed : object, { site }, meshes, targets);
    }
    for (const entry of this.world.entries.values()) {
      if (entry.data.stage === 'cleared') continue;
      const { nodeId, placementId } = entry.proxy.userData;
      visibleMeshes(entry.data.stage === 'stump' ? entry.stump : entry.group,
        { nodeId, placementId }, meshes, targets);
    }
    if (activeGuard) visibleMeshes(this.guard, { guard: true }, meshes, targets);
    const people = this.livingCast.visibleEntries();
    for (const entry of people) visibleMeshes(entry.group, { livingId: entry.actor.id }, meshes, targets);
    const blocked = this.ray.intersectObjects(this.pickOccluders, true)[0];
    const limit = Math.min(ground?.distance ?? Infinity, blocked?.distance ?? Infinity);
    const exact = this.ray.intersectObjects(meshes, false)[0];
    const axes = { q: ground?.tile.q, r: ground?.tile.r };
    const interactables = this.doors.filter(door => door.id === 0 || this.fixed.visible).map(door => door.marker);
    for (const { marker } of this.loot.values()) interactables.push(marker);
    const interactive = this.ray.intersectObjects(interactables, false)[0];
    if (interactive && interactive.distance < Math.min(limit + .17, exact?.distance ?? Infinity))
      return { ...axes, ...this.focusAnchor(interactive.object.userData) };
    if (exact && exact.distance < limit) {
      return { ...axes, ...this.focusAnchor(targets.get(exact.object)) };
    }
    // Small reeds, models with sparse silhouettes, and touch taps still have a generous
    // hit area. An actual visible target or intervening building takes precedence.
    const proxies = this.pickables.filter(proxy => this.townSites.get(proxy.userData.site)?.floor === undefined
      || this.sites[proxy.userData.site].visible).concat(this.world.pickers);
    if (activeGuard) proxies.push(this.guardPick);
    for (const entry of people) proxies.push(entry.proxy);
    if (this.vessels) proxies.push(...this.vessels.activePickProxies());
    const near = this.ray.intersectObjects(proxies, false)[0];
    if (near && near.distance < limit) {
      const target = this.focusAnchor(near.object.userData);
      if (target) return { ...axes, ...target };
    }
    // An oblique ray hits the riverbed beyond the visible point on the surface.
    // Resolve water clicks at the surface, preserving normal object target priority.
    if (ground?.point.y < 0) {
      const surface = this.ray.ray.intersectPlane(this.waterPlane, this.waterPoint);
      if (surface && (!blocked || this.ray.ray.origin.distanceToSquared(surface) < blocked.distance ** 2)
        && this.core.WaterDepth(surface.x, surface.z, this.fixed.visible) > 0) {
        this.bedRay.ray.origin.set(surface.x, 0.03, surface.z);
        const tile = this.world.groundHit(this.bedRay)?.tile;
        return { kind: 'ground', water: true, q: tile?.q, r: tile?.r, x: surface.x, z: surface.z };
      }
    }
    return ground ? { kind: 'ground', ...axes, x: ground.point.x, z: ground.point.z } : null;
  }
  focusAnchor(target) {
    if (target?.kind === 'room-action') return target;
    if (target?.realmStation && REALM_STATIONS[target.realmStation]) {
      const st = REALM_STATIONS[target.realmStation];
      return {
        kind: 'realm-station',
        id: 'realm:' + st.id,
        realmStation: st.id,
        x: st.x,
        z: st.z,
        radius: st.radius,
        lift: st.lift,
      };
    }
    if (target?.doorId !== undefined) {
      const door = this.doors[target.doorId];
      return door && { kind: 'door', doorId: door.id, id: 'door:' + door.id, x: door.x, z: door.z, radius: .55, lift: 1.12 };
    }
    if (target?.lootId !== undefined) {
      const entry = this.loot.get(target.lootId);
      return entry && { kind: 'loot', lootId: entry.id, id: 'loot:' + entry.id, x: entry.x, z: entry.z, radius: .57, lift: .40 };
    }
    if (target?.livingId) {
      const entry = this.livingCast?.people.get(target.livingId);
      if (!entry?.group.visible) return null;
      const { x, z } = entry.group.position;
      return { kind: 'person', id: 'person:' + target.livingId, livingId: target.livingId,
        x, z, radius: .46, lift: entry.proxy.scale.y * .91 };
    }
    if (target?.site !== undefined) {
      const { site } = target, at = this.siteWorld[site];
      const town = this.townSites.get(site);
      const lift = town ? town.bounds[1] * .6
        : site === 4 ? 1.65 : this.residents.get(site)?.userData.condition ? .32 : .86;
      if (at) return {
        kind: 'site', id: 'site:' + site, site, x: at.x, z: at.z,
        radius: town?.radius ?? siteMarkerRadius[site] ?? .66,
        lift,
        ...(site === 3 && this.fixed.visible ? { floor: 0.71 } : {}),
      };
    }
    if (target?.guard && this.guard.userData.alive) {
      const { x, z } = this.guard.position;
      return { kind: 'guard', id: 'guard', guard: true, x, z, radius: 0.73, lift: 1.90 };
    }
    const node = target?.nodeId !== undefined;
    const id = node ? target.nodeId : target?.placementId;
    const entry = this.world.entries.get((node ? 'node:' : 'placement:') + id);
    if (!entry || entry.data.stage === 'cleared') return null;
    const { x, z } = entry.data;
    const radius = Math.max(0.56, 0.33 + 0.27 * Math.max(entry.proxy.scale.x, entry.proxy.scale.z));
    return {
      kind: node ? 'node' : 'placement', id: (node ? 'node:' : 'placement:') + id,
      ...(node ? { nodeId: id } : { placementId: id }),
      x, z, radius, lift: Math.max(0.45, entry.proxy.scale.y * 0.83),
    };
  }
  setFocus(target, { selected = false } = {}) {
    if (selected) this.selectedTarget = target;
    else this.hoverTarget = target;
    this.updateFocus();
  }

  setNearby(target) {
    this.nearbyTarget = target;
  }

  focusObject(anchor) {
    if (!anchor) return null;
    if (anchor.realmStation) return this.vessels?.stationVisuals.get(anchor.realmStation) ?? null;
    if (anchor.site !== undefined) return anchor.site === 3 && this.fixed.visible ? this.fixed : this.sites[anchor.site];
    if (anchor.guard) return this.guard;
    if (anchor.livingId) return this.livingCast.people.get(anchor.livingId)?.group;
    const entry = this.world.entries.get(anchor.id);
    if (entry?.data.stage === 'stump') return entry.stump;
    return entry?.model;
  }

  updateFocus() {
    const selected = this.focusAnchor(this.selectedTarget);
    const hovered = this.focusAnchor(this.hoverTarget);
    const nearby = this.focusAnchor(this.nearbyTarget);
    this.selectedMark.set(selected);
    this.hoverMark.set(hovered?.id !== selected?.id ? hovered : null);
    this.nearbyMark.set(nearby?.id !== hovered?.id && nearby?.id !== selected?.id ? nearby : null);
    const primary = hovered && hovered.id !== selected?.id ? hovered : selected ?? nearby;
    const mode = primary === selected ? 'selected' : primary === hovered ? 'hover' : 'nearby';
    this.objectHighlight.set(this.focusObject(primary), mode);
  }
  targetScreen(target) {
    const anchor = this.focusAnchor(target);
    return anchor ? this.worldToScreen(anchor.x, anchor.z, anchor.lift) : null;
  }
  pointerRay(clientX, clientY) {
    const b = this.canvas.getBoundingClientRect();
    this.point.set(((clientX - b.left) / b.width) * 2 - 1, 1 - ((clientY - b.top) / b.height) * 2);
    this.ray.setFromCamera(this.point, this.camera);
  }
  // BitCraft HoldToMoveController.GetMoveDirection projects onto the player's plane.
  holdDirection(clientX, clientY, player) {
    this.pointerRay(clientX, clientY);
    this.steeringPlane.constant = -player.ground;
    const ray = this.ray.ray;
    const point = ray.intersectPlane(this.steeringPlane, this.steeringPoint);
    const dx = point ? point.x - player.x : ray.direction.x;
    const dz = point ? point.z - player.z : ray.direction.z;
    const length = Math.hypot(dx, dz);
    // The Vale's two body radii are 0.36 m.
    return length > (point ? 0.36 : 0) ? [dx / length, dz / length] : [0, 0];
  }
  preview(clientX, clientY, recipeId = null, rotation = 0) {
    if (!recipeId) {
      const picked = this.pick(clientX, clientY);
      this.world.show(picked && this.world.tile(picked.q, picked.r), null);
      return picked;
    }
    this.pointerRay(clientX, clientY);
    const ground = this.world.groundHit(this.ray);
    if (!ground) {
      this.clearPreview();
      return null;
    }
    const { x, z } = ground.point;
    return this.previewTile(x, z, recipeId, rotation);
  }
  previewTile(x, z, recipeId, rotation = 0) {
    const placement = JSON.parse(this.core.CheckPlacement(recipeId, x, z, rotation));
    const tile = this.world.tile(placement.q, placement.r);
    this.world.show(tile, placement);
    return { q: placement.q, r: placement.r, x, z, placement };
  }
  clearPreview() {
    this.world.clearPreview();
  }
  syncWorld(snapshot, immediate) {
    this.world.sync(snapshot, immediate);
    this.lighting.setPlaced(this.world.entries.values());
  }
  syncLoot(bodies) {
    const active = new Set();
    for (const body of bodies) {
      active.add(body.id);
      let entry = this.loot.get(body.id);
      if (!entry) {
        const marker = new T.Mesh(new T.BoxGeometry(1.32, .58, 1.32));
        marker.visible = false;
        marker.userData.lootId = body.id;
        entry = { marker };
        this.loot.set(body.id, entry);
        this.scene.add(marker);
      }
      Object.assign(entry, body);
      entry.marker.position.set(body.x, body.surface + .25, body.z);
      entry.marker.updateMatrixWorld(true);
    }
    for (const [id, { marker }] of this.loot) {
      if (active.has(id)) continue;
      this.scene.remove(marker);
      marker.geometry.dispose();
      marker.material.dispose();
      this.loot.delete(id);
    }
  }
  syncTown(town) {
    if (!town) return;
    this.guard.userData.released = town.campaign?.sentinelReleased;
    for (const site of this.townSites.values()) site.update?.(town);
  }
  setGridVisible(visible) {
    this.gridStrength.value = visible ? 2.2 : 1;
  }
  worldToScreen(x, z, lift = 0.5) {
    return this.projectPoint(V(x, (this.interior ? 0 : this.core.Height(x, z)) + lift, z));
  }
  waterToScreen(x, z) {
    return this.projectPoint(V(x, 0, z));
  }
  projectPoint(point) {
    const view = this.canvas.getBoundingClientRect();
    point.project(this.camera);
    return [
      view.left + (point.x + 1) * view.width * 0.5,
      view.top + (1 - point.y) * view.height * 0.5,
    ];
  }
  visibleScreenPoint(x, z, lift = 0.5) {
    const point = V(x, (this.interior ? 0 : this.core.Height(x, z)) + lift, z);
    const view = this.canvas.getBoundingClientRect();
    point.project(this.camera);
    if (point.z < -1 || point.z > 1) return null;
    return [
      view.left + (point.x + 1) * view.width * 0.5,
      view.top + (1 - point.y) * view.height * 0.5,
    ];
  }
  clearDestination() {
    this.destination = null;
    this.destinationMark.set(null);
  }
  setCombatArea(cells) {
    const radius = this.core.HexRadius() * .83;
    const positions = [];
    for (const { x, z, surface } of cells) {
      for (let side = 0; side < 6; side++) {
        for (const edge of [side, side + 1]) {
          const angle = Math.PI / 2 + edge * Math.PI / 3;
          const px = x + Math.cos(angle) * radius, pz = z + Math.sin(angle) * radius;
          positions.push(px, Math.max(surface, this.core.Height(px, pz)) + .027, pz);
        }
      }
    }
    this.combatArea.geometry.dispose();
    this.combatArea.geometry = new T.BufferGeometry();
    this.combatArea.geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    this.combatArea.visible = positions.length > 0;
  }
  clearCombatEffects() {
    this.combatEffects.clear();
    this.castUntil = 0;
  }
  combatOpponent(encounter) {
    return this.residents.get(encounter?.residentSite) ?? this.guard;
  }
  playCharm(site, state, hit) {
    const actor = this.residents.get(site);
    if (actor) this.combatEffects.play({ kind: 'charm-person', hit, critical: false },
      V(state.x, state.ground, state.z), actor.position);
  }
  equipSupporter(id) {
    if (this.armedHelper === id || !id && this.supportActor?.userData.shotTime > 0) return;
    if (this.supportGear) this.supportGear.visible = false;
    this.supportGear = this.supportActor = null;
    this.armedHelper = undefined;
    if (!id) return;
    const rig = id === 'torren' ? this.residents.get(5) : this.livingCast.people.get(id)?.rig;
    if (!rig) return;
    let gear = rig.getObjectByName('Support gear');
    if (!gear) {
      gear = new T.Group();
      gear.name = 'Support gear';
      const bow = id === 'hunter' && this.models.templates.get('hunting-bow')?.scene;
      if (bow) {
        gear.add(bow.clone(true));
        gear.rotation.x = .32;
      } else if (id === 'hunter') {
        beam(gear, 'Wood', [0,-.64,.13], [0,0,-.03], .032);
        beam(gear, 'Wood', [0,0,-.03], [0,.64,.13], .032);
        beam(gear, 'Linen', [0,-.64,.13], [0,.64,.13], .009);
      } else {
        beam(gear, 'Rope', [-.02,0,0], [-.047,-.23,.035], .014);
        beam(gear, 'Rope', [.02,0,0], [.047,-.23,.035], .014);
        box(gear, 'Leather', 0,-.24,.035,.11,.062,.046);
      }
      const hand = rig.getObjectByName('Hand.L') ?? rig.getObjectByName('HandL');
      if (hand) {
        gear.position.set(0,.045,0);
        hand.add(gear);
      } else {
        gear.position.set(-.35,.93,.13);
        rig.add(gear);
      }
    }
    gear.visible = true;
    this.supportGear = gear;
    this.supportActor = id === 'torren' ? rig : this.livingCast.people.get(id).group;
    this.armedHelper = id;
  }
  impulse(strength = 0.11, pause = 0.038) {
    if (this.river.reduced.matches) return;
    this.shake = Math.min(0.24, Math.max(this.shake, strength));
    this.hitPause = Math.max(this.hitPause, pause);
  }
  playCombatEffect(effect, state, encounter) {
    const player = V(state.x, state.ground, state.z);
    const opponent = this.combatOpponent(encounter);
    const foe = opponent === this.guard ? V(state.guardX, this.core.Height(state.guardX, state.guardZ), state.guardZ)
      : opponent.position;
    if ((effect.kind === 'ally-bow' || effect.kind === 'ally-sling') &&
        Number.isFinite(effect.originX) && Number.isFinite(effect.originZ)) {
      const origin = V(effect.originX, this.core.LivingSurface(effect.originX, effect.originZ), effect.originZ);
      const citizen = this.livingCast.people.get(effect.actor);
      const helper = effect.actor === 'torren' ? this.residents.get(5) : citizen?.group;
      // Align the release to the rendered shoulders when the cast is between simulation samples.
      if (helper?.visible && Math.hypot(origin.x - helper.position.x, origin.z - helper.position.z) < 1.1)
        origin.copy(helper.position);
      if (helper) {
        helper.userData.shotYaw = Math.atan2(foe.x - origin.x, foe.z - origin.z);
        helper.userData.shotTime = .52;
      }
      this.combatEffects.play(effect, origin, foe);
      if (effect.hit) {
        this.impulse(effect.critical ? 0.18 : 0.09, effect.critical ? 0.06 : 0.032);
        if (!this.river.reduced.matches) triggerActorRecoil(opponent, effect.critical ? 1.2 : 0.82, 1);
      }
      return;
    }
    this.combatEffects.play(effect, effect.actor === 'player' ? player : foe,
      effect.target === 'player' ? player : foe);
    if (effect.hit && effect.kind !== 'cure-wounds') {
      this.impulse(effect.critical ? 0.20 : 0.10, effect.critical ? 0.065 : 0.038);
      if (!this.river.reduced.matches && effect.kind !== 'charm-person') {
        const victim = effect.target === 'player' ? this.hero : opponent;
        triggerActorRecoil(victim, effect.critical ? 1.25 : 0.88, effect.target === 'player' ? -1 : 1);
      }
    }
    if (effect.actor === 'enemy' && opponent !== this.guard) opponent.userData.strikeUntil = this.t + 0.42;
    if (effect.actor === 'player' && ['sacred-flame', 'guiding-bolt', 'cure-wounds'].includes(effect.kind)
      && !this.river.reduced.matches) this.castUntil = this.t + 0.64;
  }
  syncResidents(values) {
    for (let i = 0; i < values.length; i += 7) {
      const [site, x, z, facing, activity, condition, ground] = values.slice(i, i + 7);
      const resident = this.residents.get(site);
      if (!resident) continue;
      const data = resident.userData;
      data.travel = Math.hypot(resident.position.x - x, resident.position.z - z) > .0001;
      data.facing = facing;
      data.activity = activity;
      data.condition = condition;
      this.siteWorld[site].set(x, ground, z);
      resident.position.copy(this.siteWorld[site]);
      const proxy = this.residentProxies.get(site);
      if (proxy) {
        proxy.position.set(x, ground + (condition ? 0.28 : 0.77), z);
        proxy.scale.y = condition ? 0.38 : 1;
      }
    }
  }
  updateDestination(state, dt, playing) {
    const { destinationX: x, destinationZ: z, destinationGround: surface } = state;
    if (playing && state.planned > 0 && Number.isFinite(x) && Number.isFinite(z)) {
      if (this.destination?.x !== x || this.destination?.z !== z) {
        const ground = this.core.Height(x, z);
        const wet = this.core.WaterDepth(x, z, !!state.built) > 0;
        const floor = wet ? 0 : surface > ground + 0.02 ? surface : undefined;
        this.destination = { x, z, floor, radius: 0.34 };
        this.destinationAge = 0;
        this.destinationMark.set(this.destination);
      }
      this.destinationFade = 1;
      this.destinationAge += dt;
      const pulse = this.river.reduced.matches ? 0 : Math.max(0, 1 - this.destinationAge * 4);
      this.destinationMark.setOpacity(0.72 + 0.25 * pulse);
      return;
    }
    if (!this.destination) return;
    // A completed route gets a short fade. Interruptions clear immediately.
    const arrived = Math.hypot(state.x - this.destination.x, state.z - this.destination.z) < 0.22;
    this.destinationFade -= dt * 5;
    if (playing && arrived && this.destinationFade > 0)
      this.destinationMark.setOpacity(0.72 * this.destinationFade);
    else this.clearDestination();
  }

  updateObjectiveMarker(s, playing, encounter) {
    const site = s.objective, at = this.siteWorld[site];
    this.marker.visible = playing && !!at && encounter?.phase !== 'active';
    if (!this.marker.visible) return;
    const sentinel = site === 4 && s.guardHealth > 0 && !this.guard.userData.released;
    this.marker.position.copy(sentinel ? this.guard.position : at);
    const height = sentinel ? 2.55 : this.townSites.get(site)?.height ?? siteMarkerHeight[site];
    this.marker.position.y += height + (this.river.reduced.matches ? 0 : .055 * Math.sin(this.t * 2.3));
    this.marker.quaternion.copy(this.camera.quaternion);
  }

  syncOvenFire(fuel) {
    const lit = (fuel ?? 0) > 0;
    if (!this.ovenFire) return;
    this.ovenFire.visible = lit;
    this.ovenFire.userData.disabled = !lit;
  }

  setRealmAtmosphere(profile) {
    this.realmAtmosphere = profile ?? null;
    this.atmosphere.setRealmAtmosphere?.(profile);
    this.lastSolarKey = '';
    if (this.windStrength) {
      this.windStrength.value = Number.isFinite(profile?.windStrength) ? profile.windStrength : 1;
    }
    const uniforms = this.water?.material?.uniforms;
    if (uniforms) {
      const hasCustom = profile && (profile.blend ?? 0) > 0.01;
      uniforms.deepWater.value.set(hasCustom && profile.waterDeep ? profile.waterDeep : environment.deepWater);
      uniforms.flowWater.value.set(hasCustom && profile.waterFlow ? profile.waterFlow : environment.flowWater);
      uniforms.bankWater.value.set(hasCustom && profile.waterBank ? profile.waterBank : environment.bankWater);
    }
  }

  frame(s, dt, playing, encounter, hours = 7.55, transit = null) {
    this.t += dt;
    this.syncRoom(s, playing);
    if (this.interior) {
      this.hero.position.set(s.x, 0, s.z);
      const turn = s.facing - this.hero.rotation.y;
      this.hero.rotation.y += Math.atan2(Math.sin(turn), Math.cos(turn)) * (1 - Math.exp(-17 * dt));
      this.gatherTool.show(-1);
      this.torch.frame(this.t, dt, s, { playing, indoors: true, dusk: 0 });
      this.grassFoot.value.set(0, -99, 0, 0);
      this._heroExtras.reduced = this.river.reduced.matches;
      this._heroExtras.waterDepth = 0;
      this._heroExtras.slope = 0;
      this._heroExtras.lookAt = null;
      this._heroExtras.workStyle = null;
      this._heroExtras.prone = false;
      this.hero.userData.animate?.(
        s.speed > .12 ? 'walk' : 'idle',
        dt,
        undefined,
        T.MathUtils.clamp(s.speed / 3.1, .45, 1.15),
        this._heroExtras,
      );
      this.wadingEvent = null;
      this.cameraPose(dt, playing, null);
      this.renderer.render(this.interior.scene, this.camera);
      return;
    }
    this.world.frame(dt, this.t);
    const uniforms = this.water.material.uniforms;
    uniforms.t.value = this.t;
    if (!this.river.reduced.matches) this.atmosphere.setTime?.(this.t);
    const hour = ((hours % 24) + 24) % 24;
    const targetNight = this.bellNight ? 1 : 0;
    if (this.bellNightBlend !== targetNight) {
      const blended = T.MathUtils.damp(this.bellNightBlend, targetNight, 4.4, dt);
      this.bellNightBlend = this.river.reduced.matches || Math.abs(blended - targetNight) < 0.002 ? targetNight : blended;
    }
    const solarKey = `${Math.round(hour * 120)}|${Math.round(this.bellNightBlend * 200)}`;
    if (solarKey !== this.lastSolarKey) {
      this.lastSolarKey = solarKey;
      uniforms.dusk.value = this.atmosphere.setSolarTime(hour, this.bellNightBlend);
    }
    const landed = this.river.frame(this.t, dt);
    this.vessels.frame(this.t, dt, transit, this.river.reduced.matches, s);
    this.wildlife.frame(this.t, hours, s, playing);
    this.livingCast.frame(dt, s, this.river.reduced.matches, this.zoom, uniforms.dusk.value);
    this.wind.value = this.river.reduced.matches ? 0 : this.t;
    if (!this.river.reduced.matches) {
      for (const { mesh, phase } of this.pennants) {
        mesh.rotation.y = 0.09 * Math.sin(this.t * 2.1 + phase) + 0.04 * Math.sin(this.t * 4.7 + phase * 1.9);
        mesh.rotation.z = 0.04 * Math.sin(this.t * 2.9 + phase);
      }
      for (let i = 0; i < this.stationFires.length; i++) {
        const fire = this.stationFires[i];
        if (!fire.visible) continue;
        const flicker = 1 + 0.09 * Math.sin(this.t * 9.5 + i * 2.4) + 0.06 * Math.sin(this.t * 16.3 + i);
        fire.scale.set(0.95 + 0.05 * flicker, flicker, 0.95 + 0.05 * flicker);
      }
      for (const puff of this.smokePuffs) {
        const live = puff.source.active();
        puff.mesh.visible = live;
        if (!live) continue;
        const cycle = (this.t * 0.22 + puff.offset) % 1;
        const { pos, scale } = puff.source;
        puff.mesh.position.set(
          pos.x + cycle * 0.62 + Math.sin(this.t * 1.1 + puff.sway) * 0.14 * cycle,
          pos.y + cycle * 2.15,
          pos.z - cycle * 0.28 + Math.cos(this.t * 0.9 + puff.sway) * 0.11 * cycle,
        );
        const grow = scale * (0.55 + cycle * 1.75);
        puff.mesh.scale.set(grow, grow * 0.85, grow);
        puff.mesh.rotation.y = this.t * 0.4 + puff.sway;
        puff.mesh.material.opacity = 0.34 * Math.sin(cycle * Math.PI);
      }
    } else {
      for (const puff of this.smokePuffs) puff.mesh.visible = false;
    }
    if (!this.river.reduced.matches) {
      const duskAmt = uniforms.dusk.value;
      const firefly = duskAmt > 0.28;
      // Three-biome micro-climate particulates inspired by our Gothic 3 regional study:
      // Rimeward Heights ridge (Nordmar frost glints, B08), Saltward Expanse ridge (Varant sand dust, B10),
      // and Bellwether / Alder Basin (sunlit pollen by day, golden fireflies at dusk, B04).
      const inRimeward = playing && s.x > 8.5 && s.z < -6.8;
      const inSaltward = playing && s.x > 10.5 && s.z > 4.2;
      const realmMote = this.realmAtmosphere && (this.realmAtmosphere.blend ?? 0) > 0.05
        ? this.realmAtmosphere.moteKind
        : null;
      const realmColor = this.realmAtmosphere?.moteColor ?? environment.paper;
      for (const m of this.ambientMotes) {
        m.mesh.visible = true;
        const driftY = realmMote === 'embers' || realmMote === 'rift-motes'
          ? 0.25 + ((this.t * 0.42 + m.phase * 0.35) % 2.15)
          : realmMote === 'ash' || inRimeward
            ? 1.95 - ((this.t * 0.30 + m.phase * 0.37) % 1.75)
            : inSaltward
              ? 0.35 + ((this.t * 0.24 + m.phase * 0.31) % 1.45)
              : m.oy + Math.sin(this.t * 1.1 + m.phase) * 0.22;
        const wx = s.x + m.ox + Math.sin(this.t * (inSaltward ? 0.65 : 0.45) + m.phase) * 1.1;
        const wz = s.z + m.oz + Math.cos(this.t * 0.38 + m.phase * 1.2) * 1.1;
        const wy = this.core.Height(wx, wz) + driftY;
        m.mesh.position.set(wx, wy, wz);
        const pulse = 0.5 + 0.5 * Math.sin(this.t * (firefly || realmMote === 'embers' ? 3.2 : 1.4) + m.phase * 2.1);
        m.mesh.scale.setScalar(
          realmMote === 'embers' || realmMote === 'rift-motes'
            ? 0.8 + pulse * 0.55
            : inRimeward ? 0.72 : firefly ? 0.85 + pulse * 0.55 : 0.65,
        );
        m.mesh.material.color.set(
          realmMote
            ? realmColor
            : inRimeward ? '#d6ecff' : inSaltward ? pigment('Ochre') : firefly ? pigment('Flame') : environment.paper,
        );
        m.mesh.material.opacity = realmMote
          ? 0.28 + pulse * 0.48
          : inRimeward
            ? 0.28 + pulse * 0.32
            : inSaltward
              ? 0.22 + pulse * 0.26
              : firefly
                ? 0.25 + pulse * 0.62
                : 0.16 + pulse * 0.18;
      }
    } else {
      for (const m of this.ambientMotes) m.mesh.visible = false;
    }
    const reducedMotion = this.river.reduced.matches;
    this.skiff.position.y = -0.115 + (reducedMotion ? 0 : 0.024 * Math.sin(this.t * 1.34));
    this.skiff.rotation.z = reducedMotion ? 0 : 0.037 * Math.sin(this.t * 0.87);
    this.skiff.rotation.x = reducedMotion ? 0 : 0.019 * Math.sin(this.t * 1.13 + 0.7);
    this.skiff.rotation.y = skiffMooring.yaw + (reducedMotion ? 0 : 0.018 * Math.sin(this.t * 0.61));
    for (const [site, resident] of this.residents) {
      const data = resident.userData;
      const fighting = encounter?.residentSite === site;
      const facingPlayer = fighting || this.dialogueFocus === resident;
      const shooting = data.shotTime > 0;
      if (shooting) data.shotTime = Math.max(0, data.shotTime - dt);
      const desired = shooting ? data.shotYaw : facingPlayer ? Math.atan2(s.x - resident.position.x, s.z - resident.position.z)
        : data.facing ?? resident.rotation.y;
      const delta = desired - resident.rotation.y;
      resident.rotation.y += Math.atan2(Math.sin(delta), Math.cos(delta)) * (1 - Math.exp(-8 * dt));
      const down = data.condition || fighting && encounter.enemy.hp <= 0;
      resident.rotation.z += ((down ? -Math.PI * .44 : 0) - resident.rotation.z) * (1 - Math.exp(-9 * dt));
      resident.position.y = this.siteWorld[site].y + Math.abs(Math.sin(resident.rotation.z)) * .16;
      let pose = 'idle';
      if (!down) {
        if (shooting) pose = 'release-shot';
        else if (data.activity === 1 || data.activity === 3 || fighting && data.travel) pose = 'walk';
        else if (this.t < data.strikeUntil) pose = 'work';
        else if (this.t < data.talkUntil) pose = 'talk';
        else if (!fighting && this.dialogueFocus !== resident && data.activity === 2) pose = 'work';
      }
      data.motionExtras ??= { lookTarget: { x: 0, y: 0, z: 0 } };
      const nearHero = Math.hypot(s.x - resident.position.x, s.z - resident.position.z) < 5.8;
      if (!down && !shooting && (facingPlayer || nearHero)) {
        data.motionExtras.lookTarget.x = s.x;
        data.motionExtras.lookTarget.y = s.ground + 1.56;
        data.motionExtras.lookTarget.z = s.z;
        data.motionExtras.lookAt = data.motionExtras.lookTarget;
      } else {
        data.motionExtras.lookAt = null;
      }
      data.motionExtras.reduced = reducedMotion;
      data.motionExtras.prone = down;
      data.motionExtras.conversing = this.dialogueFocus === resident || this.t < data.talkUntil;
      data.motionExtras.workStyle = pose === 'work' && site === 6 ? 'ledger' : null;
      resident.userData.animate?.(pose, dt, undefined, data.activity === 3 ? 1.65 : 1, data.motionExtras);
    }
    for (const { object, floor, actor } of this.townSites.values()) {
      if (floor !== undefined) object.visible = !!s.built;
      if (actor) {
        const ax = object.position.x + actor.position.x;
        const az = object.position.z + actor.position.z;
        const nearPlayer = object.visible && (Math.hypot(s.x - ax, s.z - az) < 4.5 || this.t < actor.userData.talkUntil);
        if (object.visible) {
          const desired = nearPlayer ? Math.atan2(s.x - ax, s.z - az) : actor.userData.baseYaw ?? actor.rotation.y;
          const turnDelta = desired - actor.rotation.y;
          actor.rotation.y += Math.atan2(Math.sin(turnDelta), Math.cos(turnDelta)) * (1 - Math.exp(-7 * dt));
        }
        actor.userData.motionExtras ??= { lookTarget: { x: 0, y: 0, z: 0 } };
        actor.userData.motionExtras.reduced = reducedMotion;
        actor.userData.motionExtras.conversing = this.t < actor.userData.talkUntil;
        if (nearPlayer) {
          actor.userData.motionExtras.lookTarget.x = s.x - object.position.x;
          actor.userData.motionExtras.lookTarget.y = s.ground - object.position.y + 1.56;
          actor.userData.motionExtras.lookTarget.z = s.z - object.position.z;
          actor.userData.motionExtras.lookAt = actor.userData.motionExtras.lookTarget;
        } else {
          actor.userData.motionExtras.lookAt = null;
        }
        actor.userData.animate?.(this.t < actor.userData.talkUntil ? 'talk' : 'idle', dt, undefined, 1, actor.userData.motionExtras);
      }
    }
    this.hero.position.set(s.x, s.ground, s.z);
    this.grassFoot.value.set(s.x, s.ground, s.z, playing && !this.river.reduced.matches ? 1 : 0);
    this.torch.frame(this.t, dt, s, { playing, indoors: false, dusk: uniforms.dusk.value });
    if (!this.river.reduced.matches) {
      if (this.lastHeroPos) {
        const moved = Math.hypot(s.x - this.lastHeroPos.x, s.z - this.lastHeroPos.z);
        if (moved > 0.008 && moved < 1.5 && this.lastHeroPos.y !== undefined) {
          const grade = T.MathUtils.clamp((s.ground - this.lastHeroPos.y) / moved, -0.35, 0.35);
          this.heroSlope = T.MathUtils.damp(this.heroSlope, grade, 10, dt);
        } else {
          this.heroSlope = T.MathUtils.damp(this.heroSlope, 0, 8, dt);
        }
        if (s.speed > 2.6 && s.waterDepth < 0.02 && moved < 1.5) {
          this.footStride += moved;
          if (this.footStride >= 0.68) {
            this.footStride = 0;
            const puff = this.footDust[this.dustCursor++ % this.footDust.length];
            const backX = -Math.sin(s.facing), backZ = -Math.cos(s.facing);
            puff.age = 0;
            puff.mesh.position.set(s.x + backX * 0.14, s.ground + 0.06, s.z + backZ * 0.14);
            puff.vx = backX * 0.45 + (Math.sin(this.t * 17) * 0.16);
            puff.vy = 0.42;
            puff.vz = backZ * 0.45 + (Math.cos(this.t * 13) * 0.16);
            puff.mesh.visible = true;
          }
        }
      }
      this.lastHeroPos = { x: s.x, y: s.ground, z: s.z };
      for (const puff of this.footDust) {
        if (puff.age >= puff.duration) {
          puff.mesh.visible = false;
          continue;
        }
        puff.age += dt;
        const p = Math.min(1, puff.age / puff.duration);
        puff.mesh.position.x += puff.vx * dt;
        puff.mesh.position.y += puff.vy * dt * (1 - p * 0.7);
        puff.mesh.position.z += puff.vz * dt;
        const scale = 0.055 + p * 0.11;
        puff.mesh.scale.set(scale, scale * 0.7, scale);
        puff.mesh.material.opacity = 0.36 * (1 - p);
      }
    } else {
      for (const puff of this.footDust) puff.mesh.visible = false;
    }
    this.gatherTool.show(playing ? s.gatherTool : -1);
    const prone = encounter?.player.prone || s.health <= 0;
    this.hero.rotation.z += ((prone ? -Math.PI * 0.44 : 0) - this.hero.rotation.z) * (1 - Math.exp(-10 * dt));
    this.hero.position.y += Math.abs(Math.sin(this.hero.rotation.z)) * 0.19;
    const turn = Math.atan2(
      Math.sin(s.facing - this.hero.rotation.y),
      Math.cos(s.facing - this.hero.rotation.y),
    );
    this.hero.rotation.y += turn * (1 - Math.exp(-17 * dt));
    const wet = s.waterDepth > 0.027;
    const running = !wet && s.speed > (this.hero.userData.pose === 'run' ? 3.65 : 4);
    const pose = prone ? 'idle' : s.roll > 0 ? 'roll' : s.strike > 0 ? 'strike'
      : this.t < this.castUntil ? 'cast' : s.work >= 0 ? 'work'
      : running ? 'run' : s.speed > 0.12 ? 'walk' : 'idle';
    let pace = 1;
    if (pose === 'run') pace = T.MathUtils.clamp(s.speed / 4.65, .84, 1.2);
    if (pose === 'walk') pace = T.MathUtils.clamp(s.speed / (wet ? 2.75 : 3.25), .43, 1.1);
    // The Work clip lowers the hands halfway through. End each gather cycle at contact.
    const workPhase = pose === 'work' && s.gatherTool >= 0 ? (s.workFraction + .5) % 1 : undefined;
    let heroLookAt = null;
    if (playing && !prone) {
      if (this.dialogueFocus) {
        this._heroLook.x = this.dialogueFocus.position.x;
        this._heroLook.y = this.dialogueFocus.position.y + 1.56;
        this._heroLook.z = this.dialogueFocus.position.z;
        heroLookAt = this._heroLook;
      } else if (encounter?.phase === 'active') {
        const foe = this.combatOpponent(encounter);
        this._heroLook.x = foe.position.x;
        this._heroLook.y = foe.position.y + 1.58;
        this._heroLook.z = foe.position.z;
        heroLookAt = this._heroLook;
      } else {
        const focus = this.focusAnchor(this.selectedTarget ?? this.hoverTarget ?? this.nearbyTarget);
        if (focus && (focus.kind === 'person' || focus.kind === 'guard' || focus.site === 5 || focus.site === 6 || focus.realmStation === 'realm-envoy')) {
          this._heroLook.x = focus.x;
          this._heroLook.y = this.core.Height(focus.x, focus.z) + 1.54;
          this._heroLook.z = focus.z;
          heroLookAt = this._heroLook;
        }
      }
    }
    this._heroExtras.reduced = reducedMotion;
    this._heroExtras.waterDepth = s.waterDepth ?? 0;
    this._heroExtras.slope = this.heroSlope;
    this._heroExtras.lookAt = heroLookAt;
    this._heroExtras.lookWeight = this.dialogueFocus || encounter?.phase === 'active' ? 0.94 : 0.72;
    this._heroExtras.conversing = !!this.dialogueFocus;
    this._heroExtras.workStyle = pose === 'work' ? inferWorkStyle('', 'traveler', s.gatherTool) : null;
    this._heroExtras.prone = prone;
    this.hero.userData.animate?.(pose, dt, workPhase, pace, this._heroExtras);
    this.wadingEvent = this.wading.frame(s, dt, playing);
    const guardTravel = Math.hypot(
      this.guard.position.x - s.guardX,
      this.guard.position.z - s.guardZ,
    );
    this.guard.userData.alive = !!s.built && s.guardHealth > 0;
    this.guard.position.set(s.guardX, this.core.Height(s.guardX, s.guardZ), s.guardZ);
    this.guardPick.position.copy(this.guard.position).y += 1.0;
    if (s.guardHealth > 0)
      this.guard.rotation.y = s.built ? Math.atan2(s.x - s.guardX, s.z - s.guardZ) : -1.1;
    const sentinelFighting = encounter && !(encounter.residentSite >= 0);
    if (playing && s.guardHealth > 0 && !this.guard.userData.released) {
      this._guardLook.x = s.x;
      this._guardLook.y = s.ground + 1.56;
      this._guardLook.z = s.z;
      this._guardExtras.lookAt = this._guardLook;
    } else {
      this._guardExtras.lookAt = null;
    }
    this._guardExtras.reduced = reducedMotion;
    this._guardExtras.lookRange = 9.5;
    this.guard.userData.animate?.(
      s.guardHealth === 0
        ? 'down'
        : sentinelFighting && s.guardPhase === 1
          ? 'brace'
          : sentinelFighting && s.guardPhase === 2
            ? 'strike'
            : s.built && guardTravel > 0.0001
              ? 'walk'
              : 'idle',
      dt,
      undefined,
      guardTravel > 0.0001 && dt > 0 ? T.MathUtils.clamp((guardTravel / dt) / 2.26, 0.45, 1.35) : 1,
      this._guardExtras,
    );
    this.warning.visible = !!sentinelFighting && this.guard.visible && s.guardHealth > 0 && s.guardPhase === 1;
    this.warning.position.copy(this.guard.position);
    this.warning.position.y += 0.09;
    if (this.warning.visible) {
      this.warning.material.opacity = this.river.reduced.matches ? 0.78 : 0.66 + 0.16 * Math.sin(this.t * 5.2);
    }
    if (this.combatArea.visible) {
      this.combatArea.material.opacity = this.river.reduced.matches ? 0.36 : 0.32 + 0.08 * Math.sin(this.t * 2.4);
    }
    this.fixed.visible = !!s.built;
    this.broken.visible = !s.built;
    this.updateDestination(s, dt, playing);
    this.updateFocus();
    if (this.hitPause > 0) {
      this.hitPause = Math.max(0, this.hitPause - dt);
    } else {
      this.combatEffects.frame(dt);
    }
    this.cameraPose(dt, playing, encounter);
    this.updateObjectiveMarker(s, playing, encounter);
    this.lighting.frame(this.camera, this.target, this.t, dt, this.river.reduced.matches);
    if (this.softwareRenderer && this.shadowFrame++ % 4 === 0)
      this.renderer.shadowMap.needsUpdate = true;
    this.renderer.render(this.scene, this.camera);
    return landed;
  }
}
