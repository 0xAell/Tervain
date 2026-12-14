import * as T from 'three';
import { Models } from './models.js';
import { GatherTool } from './gather-tool.js';
import { makeTargetMark } from './target-mark.js';
import { makeReedPunt, puntWakeGLSL, puntWaterLevel } from './solo-boat-scene.js';
import { caravanWakeGLSL, makeCaravanScene } from './solo-caravan-scene.js';
import { marketClerkFallback, releaseSceneObject, sceneryTemplates, structureModel, syncMarketCounter, villageRoleFallback } from './solo-scene-assets.js';

const span = 16, radius = .56, spacing = Math.sqrt(3) * radius, row = .84;
const turn = 2 * Math.PI;
const directions = [[0,1],[1,0],[1,-1],[0,-1],[-1,0],[-1,1]];
const corners = Array.from({ length: 6 }, (_, i) => {
  const a = Math.PI / 2 - i * turn / 6;
  return [Math.cos(a) * radius, Math.sin(a) * radius];
});
const edges = corners.flatMap(([x, z], i) => {
  const next = corners[(i + 1) % 6];
  return [[x, z], [(x + next[0]) / 2, (z + next[1]) / 2]];
});
const hexX = (q, r) => (q + .5 * r) * spacing;
const hexZ = r => r * row;
const key = (q, r) => q + ',' + r;
const sky = '#bbd3d4';
const villageRoles = new Set(['cartwright','hearthkeeper','scout','surveyor']);
const terrainColors = ['#4d7376', '#a5a589', '#91a77a', '#718e75', '#a1a396', '#b3a480', '#a6a17e']
  .map(color => new T.Color(color));
const earth = new T.Color('#b4a17a');
const effectColors = ['#c0a67b', '#a77346', '#9fa9a5', '#a4a476', '#b67859', '#5f9c89', '#93697a'];
const tint = new T.Color();
const idleEmbers = new T.Color('#4f3526'), workingEmbers = new T.Color('#e7984f');
const ease = (rate, dt) => 1 - Math.exp(-rate * dt);
const waterSurface = puntWaterLevel;
const commonsRoad = (x,z) =>
  (x >= -13 && x < 34 && Math.abs(z-.55*Math.sin(x*.19)) < .49) ||
  (z > -8 && z < 9 && Math.abs(x+.19*z) < .46);
const duskSky = new T.Color('#718494'), daySky = new T.Color(sky);
const waterPlane = new T.Plane(new T.Vector3(0, 1, 0), -waterSurface);

function seedAt(q, r) {
  let n = Math.imul(q, 0x9e3779b1) ^ Math.imul(r, 0x85ebca77);
  n = Math.imul(n ^ n >>> 16, 0x7feb352d);
  return ((n ^ n >>> 15) >>> 0) / 4294967296;
}

function hexAt(x, z) {
  const r = z / row, q = x / spacing - r * .5, s = -q - r;
  let a = Math.round(q), b = Math.round(r);
  const c = Math.round(s);
  if (Math.abs(a - q) > Math.abs(c - s) && Math.abs(a - q) > Math.abs(b - r)) a = -c - b;
  else if (Math.abs(b - r) > Math.abs(c - s)) b = -c - a;
  return { q: a, r: b };
}

function groundMaterial() {
  const material = new T.MeshStandardMaterial({ roughness: 1, vertexColors: true });
  material.userData.grid = { value: .20 };
  material.onBeforeCompile = shader => {
    shader.uniforms.gridAmount = material.userData.grid;
    shader.vertexShader = 'attribute float hexCenter; attribute vec2 trailStyle; varying vec2 lane; varying float cellCenter; varying vec3 worldGround;\n' + shader.vertexShader
      .replace('#include <begin_vertex>', '#include <begin_vertex>\ncellCenter=hexCenter; worldGround=position; lane=trailStyle;');
    shader.fragmentShader = 'uniform float gridAmount; varying vec2 lane; varying float cellCenter; varying vec3 worldGround;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float aa = max(fwidth(cellCenter), .018);
        float border = (1. - smoothstep(.018, .018 + aa, cellCenter)) * gridAmount;
        float seed = sin(worldGround.x*7.9+sin(worldGround.z*1.2)*1.7)*cos(worldGround.z*6.7-worldGround.x*.81);
        float tuft = sin(worldGround.x*12.7+seed*2.) * cos(worldGround.z*17.5);
        float filtered = 1. - smoothstep(.19, .64, fwidth(worldGround.x * 12.7));
        diffuseColor.rgb *= 1. + seed*.022 + filtered*tuft*.032 - border*.23;
        // Use the same two graded corridors as SoloTerrain.OnRoad.
        vec2 road = worldGround.xz;
        float east = abs(road.y-.55*sin(road.x*.19));
        float north = abs(road.x+.19*road.y);
        float eastReach = smoothstep(-13.,-12.2,road.x)*(1.-smoothstep(33.1,34.,road.x));
        float northReach = smoothstep(-8.,-7.25,road.y)*(1.-smoothstep(8.25,9.,road.y));
        float shoulder = .045*seed;
        float nearestEdge = min(east-.03+(1.-eastReach),north+(1.-northReach));
        float corridor = max(eastReach*(1.-smoothstep(.34,.49,east+shoulder)),
          northReach*(1.-smoothstep(.32,.46,north+shoulder)));
        float wheelRuts = 1.-smoothstep(.022,.089+fwidth(nearestEdge),abs(nearestEdge-.231));
        float roadGrit = sin(road.x*27.1+sin(road.y*18.8))*cos(road.y*31.2);
        float roadDetail = 1.-smoothstep(.18,1.15,length(fwidth(road))*25.);
        vec3 dryRoad = vec3(.379,.283,.176)*(1.+.041*seed+.075*roadDetail*roadGrit-.078*wheelRuts);
        diffuseColor.rgb = mix(diffuseColor.rgb,dryRoad,corridor*.86);
        if (lane.y > 0.) {
          vec2 p = worldGround.xz;
          float scuff = sin(p.x*8.37 + p.y*3.24 + sin(p.y*6.2)*.92) * sin(p.y*11.23 - p.x*1.82);
          float edge = smoothstep(.29,.58,lane.x + scuff*.061);
          float grain = sin(p.x*24.+sin(p.y*18.)*1.9) * cos(p.y*27. + sin(p.x*21.)*.82);
          float size = 1. - smoothstep(.22,1.3,length(fwidth(p))*27.);
          float fleck = smoothstep(.40,.85,grain)*size;
          vec3 soil = vec3(.427,.307,.189)*(1.+scuff*.09);
          vec3 gravel = vec3(.464,.399,.302)*(1.+scuff*.11+size*grain*.107+fleck*.24);
          float finished = smoothstep(.53,.98,lane.y);
          vec3 bedding = mix(soil,gravel,finished)*(1.-border*.11);
          diffuseColor.rgb = mix(diffuseColor.rgb,bedding,edge*mix(.74,1.,finished));
        }`);
  };
  return material;
}

function streamMaterial(puntWake,caravanWake) {
  return new T.ShaderMaterial({
    uniforms: {
      elapsed: { value: 0 }, shallow: { value: new T.Color('#77af9d') },
      deep: { value: new T.Color('#326474') }, shine: { value: new T.Color('#dceae0') },
      horizon: { value: new T.Color(sky) }, puntWake, caravanWake,
    },
    vertexShader: `
      attribute float bed;
      varying float depth;
      varying vec3 streamPoint;
      void main() {
        streamPoint = position;
        depth = -bed;
        gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.);
      }`,
    fragmentShader: `
      precision highp float;
      uniform float elapsed;
      uniform vec3 shallow, deep, shine, horizon;
      varying float depth;
      varying vec3 streamPoint;
      ${puntWakeGLSL}
      ${caravanWakeGLSL}
      void main() {
        if (depth < .006) discard;
        vec2 p = streamPoint.xz;
        float crossCurrent = sin(p.x*.57-p.y*.36+elapsed*.56);
        float ribbon = sin(p.y*2.08+p.x*.82-elapsed*1.39+1.19*crossCurrent+.40*sin(p.x*2.2+p.y*.93));
        float detail = sin(p.x*4.75-p.y*3.14+elapsed*1.16+1.26*sin(p.y*.72));
        float breakUp = sin(p.x*1.55+p.y*.92+1.16*sin(p.x*.28+p.y*.81)-elapsed*.55);
        float filterWave = 1. - smoothstep(.33,1.32,length(fwidth(p))*7.15);
        float shineBand = smoothstep(.87,.994,ribbon) * smoothstep(.48,.94,breakUp) * .21 * filterWave;
        float rim = (1.-smoothstep(.008,.08,depth))*(.12+.32*smoothstep(-.19,.83,detail));
        vec3 cameraRay = cameraPosition - streamPoint;
        float fresnel = pow(1.-normalize(cameraRay).y, 3.);
        vec3 color = mix(shallow,deep,smoothstep(.03,1.12,depth));
        color = mix(color,horizon,.32*fresnel);
        color *= 1. + (ribbon*.068+detail*.031+crossCurrent*.025)*filterWave;
        color = mix(color,shine,shineBand+rim+soloPuntWake(p,elapsed)+soloCaravanWake(p,elapsed));
        color = mix(color,horizon,smoothstep(19.,64.,length(cameraRay))*.83);
        gl_FragColor=vec4(color,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  });
}

function followAxis(target, velocity, previous, goal, dt) {
  if (dt <= 0) { target.copy(goal); velocity.set(0, 0, 0); }
  else {
    for (const axis of ['x', 'y', 'z']) {
      const rate = axis === 'y' ? 8 : 13;
      const travel = (goal[axis] - previous[axis]) / dt;
      const lag = 2 * travel / rate;
      const difference = target[axis] - previous[axis] + lag;
      const speed = velocity[axis] - travel;
      const acceleration = speed + rate * difference;
      const decay = Math.exp(-dt * rate);
      target[axis] = goal[axis] - lag + (difference + acceleration * dt) * decay;
      velocity[axis] = travel + (speed - acceleration * rate * dt) * decay;
    }
  }
  previous.copy(goal);
}

function makeContact() {
  const geometry = new T.CircleGeometry(1, 15).rotateX(-Math.PI / 2);
  const material = new T.MeshBasicMaterial({ color: '#384c39', transparent: true, opacity: .19, depthWrite: false });
  material.onBeforeCompile = shader => {
    shader.vertexShader = 'varying vec2 contactUv;\n' + shader.vertexShader
      .replace('#include <uv_vertex>', '#include <uv_vertex>\ncontactUv=uv;');
    shader.fragmentShader = 'varying vec2 contactUv;\n' + shader.fragmentShader
      .replace('#include <alphatest_fragment>', '#include <alphatest_fragment>\ndiffuseColor.a *= 1.-smoothstep(.075,.50,length(contactUv-.5));');
  };
  return { geometry, material };
}

export class SoloScene {
  constructor(canvas, readChunk) {
    this.canvas = canvas;
    this.readChunk = readChunk;
    this.scene = new T.Scene();
    this.scene.background = new T.Color(sky);
    this.scene.fog = new T.Fog(sky, 25, 69);
    this.renderer = new T.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = T.PCFShadowMap;
    this.renderer.outputColorSpace = T.SRGBColorSpace;
    this.renderer.toneMapping = T.NeutralToneMapping;
    this.ambient = new T.HemisphereLight('#ecf4e2', '#8ea5a2', 1.99);
    this.scene.add(this.ambient);
    this.sun = new T.DirectionalLight('#fff2d8', 2.32);
    this.sun.castShadow = true;
    this.sun.shadow.mapSize.set(1024,1024);
    Object.assign(this.sun.shadow.camera, { left:-10, right:10, top:10, bottom:-10, far:36 });
    this.sun.shadow.normalBias = .034;
    this.sun.shadow.bias = -.00028;
    this.scene.add(this.sun, this.sun.target);
    this.camera = new T.PerspectiveCamera(44, 1, .1, 97);
    this.land = groundMaterial();
    this.caravan = makeCaravanScene(this.scene);
    this.punt = makeReedPunt();
    this.scene.add(this.punt.root);
    this.water = streamMaterial(this.punt.wakeUniform,this.caravan.wakeUniform);
    this.contact = makeContact();
    this.templates = sceneryTemplates();
    this.world = new T.Group();
    this.scene.add(this.world);
    this.chunks = new Map();
    this.data = new Map();
    this.structures = new Map();
    this.trails = new Map();
    this.pending = [];
    this.falls = [];
    this.hits = [];
    this.elapsed = 0;
    this.pose = new T.Object3D();
    this.ray = new T.Raycaster();
    this.ndc = new T.Vector2();
    this.point = new T.Vector3();
    this.target = new T.Vector3();
    this.goal = new T.Vector3();
    this.caravanAnchor = new T.Vector3();
    this.previous = new T.Vector3();
    this.velocity = new T.Vector3();
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.bearing = this.cameraBearing = -.44;
    this.pitch = this.cameraPitch = .817;
    this.distance = this.cameraDistance = 13.3;
    const slots = {
      traveler: { url:'models/traveler.glb', height:1.82, clips:{ idle:'Idle',walk:'Walk',run:'Run',work:'Work' } },
      reeve: { url:'models/reeve.glb', height:1.78, clips:{ idle:'Idle',talk:'Point' } },
      'campaign-ila': { url:'models/campaign-ila.glb', height:1.812, clips:{ idle:'Idle',talk:'Point' } },
      'field-hatchet': { url:'models/field-hatchet.glb', height:.94 },
      'field-pickaxe': { url:'models/field-pickaxe.glb', height:.90 },
      'field-sickle': { url:'models/field-sickle.glb', height:.55 },
    };
    this.models = new Models(slots);
    this.hero = this.models.make('traveler', { animated:true, tracked:false });
    this.hero.scale.setScalar(.78);
    this.scene.add(this.hero);
    this.actorReady = this.models.load().then(() => {
      if (this.models.templates.has('traveler')) {
        const current = this.hero;
        this.hero = this.models.make('traveler', { animated:true, tracked:false });
        this.hero.scale.copy(current.scale);
        this.hero.position.copy(current.position);
        this.hero.rotation.copy(current.rotation);
        current.removeFromParent();
        this.scene.add(this.hero);
        this.tool = new GatherTool(this.hero,this.models);
        this.tool.show(0);
      }
      for (const station of this.structures.values()) {
        if (station.kind === 'stakekeeper' || station.kind === 'market')
          this.placePerson(station.group, station.kind);
      }
    });
    this.footShade = new T.Mesh(this.contact.geometry, this.contact.material);
    this.footShade.scale.set(.39, 1, .37);
    this.scene.add(this.footShade);
    const height = (x,z) => this.heightAt(x,z);
    this.hoverMark = makeTargetMark(this.scene, height, '#edf0cf', false);
    this.selectMark = makeTargetMark(this.scene, height, '#f5bc72', true);
    this.buildMark = makeTargetMark(this.scene, height, '#b8e8ab', true);
    this.denialMark = makeTargetMark(this.scene, height, '#ff9a79', true);
    this.route = new T.Line(new T.BufferGeometry(), new T.LineDashedMaterial({
      color:'#f3e1a5', dashSize:.14, gapSize:.11, transparent:true, opacity:.76, depthWrite:false,
    }));
    this.route.renderOrder = 3;
    this.scene.add(this.route);
    this.chipGeometry = new T.DodecahedronGeometry(1);
    this.chips = new T.InstancedMesh(this.chipGeometry, new T.MeshStandardMaterial({ vertexColors:false, flatShading:true }), 18);
    this.chips.count = 0;
    this.chips.frustumCulled = false;
    this.scene.add(this.chips);
    this.smokeMat = new T.MeshLambertMaterial({ color:'#e5ded1', transparent:true, opacity:.28, depthWrite:false });
    this.kilnSmoke = new T.InstancedMesh(this.chipGeometry, this.smokeMat, 8);
    this.kilnSmoke.count = 0;
    this.kilnSmoke.frustumCulled = false;
    this.scene.add(this.kilnSmoke);
    this._heroExtras = { lookTarget: { x:0, y:0, z:0 } };
    this.heroSlope = 0;
    this.lastHeroPos = null;
    this.wakePool = Array.from({ length:5 }, () => {
      const wake = new T.Mesh(new T.RingGeometry(.88, 1, 18).rotateX(-Math.PI / 2),
        new T.MeshBasicMaterial({ color:'#e9f6e2', transparent:true, depthWrite:false, opacity:.18 }));
      wake.visible = false;
      this.scene.add(wake);
      return { wake, started:-10 };
    });
    this.nextWake = 0;
    this.reset();
  }

  reset() {
    for (const { group } of this.chunks.values()) this.releaseChunk(group);
    for (const { group } of this.structures.values()) releaseSceneObject(group);
    for (const fall of this.falls) fall.pivot.removeFromParent();
    this.chunks.clear();
    this.data.clear();
    this.structures.clear();
    this.trails.clear();
    this.trailSignature = null;
    this.falls.length = 0;
    this.hits.length = 0;
    this.pending.length = 0;
    this.kilnSmoke.count = 0;
    this.lastHeroPos = null;
    this.heroSlope = 0;
    this.center = null;
    this.lastRoute = null;
    this.previousWork = null;
    this.hover = this.selected = this.placement = null;
    this.firstFrame = true;
    this.lastRevision = null;
    this.caravan.sync(null,0);
    this.punt.sync(null,0);
    this.punt.hull.userData.target = null;
    for (const wake of this.wakePool) wake.started = -10;
  }

  chunk(cq, cr) {
    const id = key(cq, cr);
    let data = this.data.get(id);
    if (!data) {
      data = Array.from(this.readChunk(cq, cr) ?? []);
      this.data.set(id, data);
    }
    return data;
  }

  getCell(q, r) {
    const cq = Math.floor(q / span), cr = Math.floor(r / span);
    const data = this.chunk(cq, cr);
    const index = ((r - cr * span) * span + q - cq * span) * 3;
    return { q, r, x:hexX(q,r), z:hexZ(r), height:data[index] ?? -2.2,
      biome:data[index+1] ?? 7, resource:data[index+2] ?? 0 };
  }

  rimHeight(cell, i) {
    const a = directions[i >> 1];
    const adjacent = this.getCell(cell.q+a[0], cell.r+a[1]).height;
    if (i % 2) return (cell.height + adjacent) * .5;
    const b = directions[(i/2+5)%6];
    return (cell.height + adjacent + this.getCell(cell.q+b[0], cell.r+b[1]).height) / 3;
  }

  heightAt(x,z) {
    const { q,r } = hexAt(x,z);
    const cell = this.getCell(q,r);
    const dx = x-cell.x, dz = z-cell.z;
    const i = Math.floor(((Math.PI / 2 - Math.atan2(dz,dx) + turn) % turn) / (turn/12));
    const j = (i+1)%12;
    const a = edges[i], b = edges[j];
    const area = a[0]*b[1] - a[1]*b[0];
    const u = (b[1]*dx-b[0]*dz)/area, v = (a[0]*dz-a[1]*dx)/area;
    return cell.height*(1-u-v) + u*this.rimHeight(cell,i) + v*this.rimHeight(cell,j);
  }

  propSlot(cell, sample) {
    if (cell.resource === 1 && cell.biome !== 3 && sample > .57) return 7;
    if (cell.resource !== 0) return cell.resource;
    if (cell.biome >= 2 && sample < .20 && !commonsRoad(cell.x,cell.z)) return sample < .085 ? 8 : 9;
    return 0;
  }

  setTrails(placements) {
    const trails = placements.filter(item => item.kind === 'trail');
    const signature = trails.map(({q,r,stage}) => q+','+r+','+stage).join('/');
    if (signature === this.trailSignature) return;
    this.trailSignature = signature;
    const next = new Map(trails.map(trail => [key(trail.q,trail.r), trail.stage === 'complete']));
    const dirty = new Set();
    for (const id of new Set([...this.trails.keys(), ...next.keys()])) {
      if (this.trails.get(id) === next.get(id)) continue;
      const [q,r] = id.split(',').map(Number);
      dirty.add(key(Math.floor(q/span),Math.floor(r/span)));
      for (const [dq,dr] of directions)
        dirty.add(key(Math.floor((q+dq)/span),Math.floor((r+dr)/span)));
    }
    this.trails = next;
    for (const id of dirty) {
      const chunk = this.chunks.get(id);
      if (chunk) this.paintTrails(chunk);
    }
  }

  setPropPose(mesh, index, cell, hidden) {
    const roll = seedAt(cell.q-201,cell.r+307);
    this.pose.position.set(cell.x,cell.height-(hidden ? .24 : .026),cell.z);
    this.pose.rotation.set(0,roll*turn,0);
    this.pose.scale.setScalar(hidden ? .002 : .88+.25*roll);
    this.pose.updateMatrix();
    mesh.setMatrixAt(index,this.pose.matrix);
  }

  paintTrails(chunk) {
    const style = chunk.land.geometry.attributes.trailStyle;
    for (const [i,{q,r}] of chunk.cells.entries()) {
      const status = this.trails.get(key(q,r));
      const kind = status === true ? 1 : status === false ? .53 : 0;
      const vertex = i*13;
      if (!kind && !style.getY(vertex)) continue;
      style.setXY(vertex,kind ? 1 : 0,kind);
      for (let j=0; j<6; j++) {
        const direct = directions[j];
        const adjacent = directions[(j+5)%6];
        const atEdge = status === true && this.trails.get(key(q+direct[0],r+direct[1])) === true;
        const atCorner = status === true && this.trails.get(key(q+adjacent[0],r+adjacent[1])) === true;
        style.setXY(vertex+1+j*2,kind ? atEdge && atCorner ? .82 : atEdge || atCorner ? .40 : .05 : 0,kind);
        style.setXY(vertex+2+j*2,kind ? atEdge ? 1 : .22 : 0,kind);
      }
    }
    style.needsUpdate = true;
    for (const mesh of chunk.group.children) {
      if (!mesh.userData.decorations) continue;
      for (const [i,cell] of mesh.userData.decorations.entries())
        this.setPropPose(mesh,i,cell,this.trails.has(key(cell.q,cell.r)));
      mesh.instanceMatrix.needsUpdate = true;
    }
  }

  buildChunk(cq, cr) {
    const group = new T.Group();
    const vertices = [], colors = [], centers = [], faces = [], wet = [], beds = [], stream = [];
    const objects = new Map(), cells = [];
    for (let r = cr*span; r < (cr+1)*span; r++) for (let q = cq*span; q < (cq+1)*span; q++) {
      const cell = this.getCell(q,r);
      const { x,z,height,biome } = cell;
      if (biome === 7) continue;
      cells.push(cell);
      const sample = seedAt(q,r), patch = seedAt(q>>2,r>>2), offset = vertices.length/3;
      const points = [[x,height,z], ...edges.map(([dx,dz], i) => [x+dx,this.rimHeight(cell,i),z+dz])];
      const water = points.some(([,y]) => y < 0);
      const offsetWater = stream.length/3;
      for (const [i, pt] of points.entries()) {
        vertices.push(...pt);
        centers.push(i ? 0 : 1);
        tint.copy(terrainColors[biome] ?? terrainColors[2])
          .lerp(earth, biome === 2 ? .12 * patch : 0)
          .multiplyScalar(.93+.11*sample+.06*patch+(i ? 0 : .018));
        colors.push(tint.r,tint.g,tint.b);
        if (water) { stream.push(pt[0],waterSurface,pt[2]); beds.push(pt[1]); }
      }
      for (let i = 0; i < 12; i++) {
        const next = 1+(i+1)%12;
        faces.push(offset,offset+1+i,offset+next);
        if (water) wet.push(offsetWater,offsetWater+1+i,offsetWater+next);
      }
      const slot = this.propSlot(cell, sample);
      if (slot && this.templates.has(slot)) {
        const list = objects.get(slot) ?? [];
        list.push(cell);
        objects.set(slot,list);
      }
    }
    const terrain = new T.BufferGeometry();
    terrain.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
    terrain.setAttribute('color',new T.Float32BufferAttribute(colors,3));
    terrain.setAttribute('hexCenter',new T.Float32BufferAttribute(centers,1));
    terrain.setAttribute('trailStyle',new T.BufferAttribute(new Float32Array(centers.length*2),2).setUsage(T.DynamicDrawUsage));
    terrain.setIndex(faces);
    terrain.computeVertexNormals();
    const land = new T.Mesh(terrain,this.land);
    land.receiveShadow = true;
    group.add(land);
    if (wet.length) {
      const geometry = new T.BufferGeometry();
      geometry.setAttribute('position',new T.Float32BufferAttribute(stream,3));
      geometry.setAttribute('bed',new T.Float32BufferAttribute(beds,1));
      geometry.setIndex(wet);
      group.add(new T.Mesh(geometry,this.water));
    }
    for (const [slot,cells] of objects) {
      const { geometry,material } = this.templates.get(slot);
      const objects = new T.InstancedMesh(geometry,material,cells.length);
      const shade = slot > 0 && slot < 8 ?
        new T.InstancedMesh(this.contact.geometry,this.contact.material,cells.length) : null;
      for (const [i,cell] of cells.entries()) {
        const roll = seedAt(cell.q-201,cell.r+307);
        const { x,z,height } = cell;
        this.setPropPose(objects,i,cell,false);
        objects.setColorAt(i,tint.setScalar(.89+roll*.18));
        if (shade) {
          this.pose.position.set(x,height+.018,z);
          this.pose.rotation.set(0,0,0);
          this.pose.scale.set(.355,1,.29);
          this.pose.updateMatrix();
          shade.setMatrixAt(i,this.pose.matrix);
        }
      }
      if (slot <= 7) objects.userData.targets = cells;
      else objects.userData.decorations = cells;
      objects.receiveShadow = true;
      objects.computeBoundingSphere();
      group.add(objects);
      if (shade) group.add(shade);
    }
    this.world.add(group);
    const chunk = { group,land,cq,cr,cells };
    if (this.trails.size) this.paintTrails(chunk);
    return chunk;
  }

  releaseChunk(group) {
    group.removeFromParent();
    for (const mesh of group.children) {
      if (mesh.isInstancedMesh) mesh.dispose();
      else mesh.geometry.dispose();
    }
  }

  updateChunks(q,r,revision) {
    const cq = Math.floor(q/span), cr = Math.floor(r/span);
    const last = this.center;
    const moved = !last || last.cq!==cq || last.cr!==cr;
    const changed = last && this.lastRevision !== revision;
    if (!last) this.lastRevision = revision;
    if (!moved && !changed && !this.pending.length) return;
    const within = (x,z,reach) => Math.abs(x-cq)<=reach && Math.abs(z-cr)<=reach;
    if (moved) {
      this.center = { cq,cr };
      const fresh = !last || !within(last.cq,last.cr,1);
      for (const [id,chunk] of this.chunks) {
        if (!fresh && within(chunk.cq,chunk.cr,3)) continue;
        this.releaseChunk(chunk.group);
        this.chunks.delete(id);
      }
      this.pending.length = 0;
      for (let z=cr-2; z<=cr+2; z++) for (let x=cq-2; x<=cq+2; x++) {
        if (!this.chunks.has(key(x,z))) this.pending.push([x,z]);
      }
      if (fresh) {
        for (const [x,z] of this.pending) this.chunks.set(key(x,z),this.buildChunk(x,z));
        this.pending.length = 0;
      } else {
        this.pending.sort(([x,z],[nx,nz]) => Math.hypot(x-cq,z-cr)-Math.hypot(nx-cq,nz-cr));
      }
    }
    if (changed) {
      this.lastRevision = revision;
      for (const id of this.data.keys()) if (!this.chunks.has(id)) this.data.delete(id);
      for (const [id,chunk] of this.chunks) {
        if (!within(chunk.cq,chunk.cr,2)) continue;
        const former = this.data.get(id);
        const next = Array.from(this.readChunk(chunk.cq,chunk.cr) ?? []);
        this.data.set(id,next);
        if (former?.length === next.length && next.every((v,i) => v===former[i])) continue;
        if (former && !this.reduced.matches) {
          for (let i=2; i<next.length; i+=3) {
            if (former[i]!==1 || next[i]===1) continue;
            const tile = (i-2)/3;
            const cell = this.getCell(chunk.cq*span+tile%span,chunk.cr*span+Math.floor(tile/span));
            this.startFall(cell);
          }
        }
        this.releaseChunk(chunk.group);
        this.chunks.set(id,this.buildChunk(chunk.cq,chunk.cr));
      }
    }
    const next = this.pending.shift();
    if (next) this.chunks.set(key(...next),this.buildChunk(...next));
    if (this.pending.length) return;
    for (const [id,chunk] of this.chunks) {
      if (within(chunk.cq,chunk.cr,2)) continue;
      this.releaseChunk(chunk.group);
      this.chunks.delete(id);
    }
    for (const id of this.data.keys()) {
      const [x,z] = id.split(',').map(Number);
      if (!within(x,z,3)) this.data.delete(id);
    }
  }

  startFall(cell) {
    const slot = cell.biome !== 3 && seedAt(cell.q,cell.r) > .57 ? 7 : 1;
    const template = this.templates.get(slot);
    if (!template) return;
    const pivot = new T.Group();
    const body = new T.Mesh(template.geometry,template.material);
    const roll = seedAt(cell.q-201,cell.r+307);
    body.scale.setScalar(.88+.25*roll);
    body.rotation.y = roll*turn;
    pivot.rotation.y = roll*turn + .8;
    pivot.position.set(cell.x,cell.height-.022,cell.z);
    pivot.add(body);
    this.scene.add(pivot);
    this.falls.push({ pivot,body,started:this.elapsed, cell, hit:false });
  }

  placePerson(group, kind) {
    if (group.userData.body) releaseSceneObject(group.userData.body);
    if (villageRoles.has(kind)) {
      const actor = villageRoleFallback(kind);
      actor.rotation.y = -.38;
      group.add(actor);
      group.userData.body = actor;
      return;
    }
    const merchant = kind === 'market';
    const converted = merchant && this.models.templates.has('campaign-ila');
    const actor = merchant && !converted ? marketClerkFallback() :
      this.models.make(merchant ? 'campaign-ila' : 'reeve', { animated:true, tracked:false });
    actor.scale.setScalar(merchant && !converted ? 1.11 : .78);
    actor.rotation.y = merchant ? -.22 : -.68;
    actor.userData.baseYaw = actor.rotation.y;
    if (merchant) actor.position.set(.250,0,.012);
    group.add(actor);
    group.userData.body = actor;
  }

  updateStructures(state, dt) {
    const present = new Set();
    const player = state.player ?? state;
    const activeKilns = [];
    this.nearestNpc = null;
    let nearestNpcDist = 4.2;
    for (const item of [...state.sites ?? [], ...state.placements ?? []]) {
      const {q,r,kind} = item;
      if (!this.chunks.has(key(Math.floor(q/span),Math.floor(r/span)))) continue;
      const id = item.id ?? key(q,r);
      const stage = item.stage ?? 'complete';
      if (kind === 'trail' && stage === 'complete') continue;
      const progress = item.progress ?? 0;
      const version = stage === 'project' ? Math.min(3,Math.floor(progress*4)) : 4;
      const plant = item.harvestReady || item.cropRipe ? 'ripe' : item.cropGrowing === false ? 'empty' : 'growing';
      const cache = key(q,r)+'/'+kind+'/'+version+'/'+plant;
      let entry = this.structures.get(id);
      present.add(id);
      if (!entry || entry.cache !== cache) {
        if (entry) releaseSceneObject(entry.group);
        const cell = this.getCell(q,r);
        const person = kind === 'stakekeeper' || villageRoles.has(kind);
        const group = person ? new T.Group() : structureModel(kind,stage,progress,plant,item.id);
        group.position.set(cell.x,cell.height,cell.z);
        const landing = kind === 'landing' ? state.voyage?.landings?.find(stop => stop.id === item.id) : null;
        if (landing) {
          group.rotation.y = Math.atan2(hexX(landing.waterQ,landing.waterR)-cell.x,hexZ(landing.waterR)-cell.z);
        } else group.rotation.y = kind === 'claim' ? .02 : -.18+seedAt(q,r)*.20;
        group.userData.target = {q,r};
        if (person || kind === 'market') this.placePerson(group,kind);
        this.scene.add(group);
        entry = {group,kind,cache};
        this.structures.set(id,entry);
      }
      if (kind === 'stakekeeper' || kind === 'market') {
        const speaking = kind === 'market' ? !!state.market :
          !!state.dialogue && (state.dialogue.site === item.id || state.dialogue.speaker === item.name);
        const actor = entry.group.userData.body;
        if (actor) {
          const gPos = entry.group.position;
          const dx = (player.x ?? 0) - gPos.x, dz = (player.z ?? 0) - gPos.z;
          const dist = Math.hypot(dx, dz);
          if (dist < nearestNpcDist) {
            nearestNpcDist = dist;
            this.nearestNpc = gPos;
          }
          const attentive = speaking || dist < 3.9;
          const baseYaw = actor.userData.baseYaw ?? (kind === 'market' ? -.22 : -.68);
          let desiredYaw = baseYaw;
          if (attentive && dist > .15) {
            const localToPlayer = Math.atan2(dx, dz) - entry.group.rotation.y;
            if (kind === 'market') {
              const offset = Math.atan2(Math.sin(localToPlayer - baseYaw), Math.cos(localToPlayer - baseYaw));
              desiredYaw = baseYaw + T.MathUtils.clamp(offset, -.58, .58);
            } else {
              desiredYaw = localToPlayer;
            }
          }
          const deltaYaw = desiredYaw - actor.rotation.y;
          actor.rotation.y += Math.atan2(Math.sin(deltaYaw), Math.cos(deltaYaw)) * (this.firstFrame ? 1 : ease(7.5, dt));
          actor.userData.motionExtras ??= { lookTarget: { x:0, y:0, z:0 } };
          const extras = actor.userData.motionExtras;
          extras.reduced = this.reduced.matches;
          extras.conversing = speaking;
          extras.workStyle = !speaking && kind === 'market' ? 'ledger' : null;
          if (attentive && dist > .15) {
            const cos = Math.cos(-entry.group.rotation.y), sin = Math.sin(-entry.group.rotation.y);
            extras.lookTarget.x = dx * cos + dz * sin;
            extras.lookTarget.y = 1.24;
            extras.lookTarget.z = -dx * sin + dz * cos;
            extras.lookAt = extras.lookTarget;
          } else {
            extras.lookAt = null;
          }
          const npcPose = speaking ? 'talk' : kind === 'market' && !attentive ? 'work' : 'idle';
          if (actor.userData.animate) {
            actor.userData.animate(npcPose, dt, undefined, 1, extras);
          } else if (!this.reduced.matches) {
            actor.position.y = .008 * Math.sin(this.elapsed * 2.1 + q);
          }
        }
      }
      if (kind === 'market') syncMarketCounter(entry.group, state.market);
      if (entry.group.userData.embers) {
        const live = state.passiveStations?.some(station => station.active && station.q === q && station.r === r) ||
          state.work?.kind === 'craft' && state.work.q === q && state.work.r === r;
        const heat = live ? .84 + (this.reduced.matches ? 0 : .14 * Math.sin(this.elapsed * 8.7 + q)) : 0;
        entry.group.userData.embers.material.color.copy(idleEmbers).lerp(workingEmbers, heat);
        if (live && !this.reduced.matches && activeKilns.length < 2) activeKilns.push(entry.group);
      }
    }
    if (activeKilns.length && !this.reduced.matches) {
      let idx = 0;
      for (const kilnGroup of activeKilns) {
        const gy = kilnGroup.rotation.y;
        const fx = kilnGroup.position.x + Math.cos(gy) * .059 - Math.sin(gy) * .095;
        const fz = kilnGroup.position.z - Math.sin(gy) * .059 - Math.cos(gy) * .095;
        const fy = kilnGroup.position.y + 1.15;
        for (let p = 0; p < 4 && idx < 8; p++) {
          const cycle = (this.elapsed * .34 + p * .25 + idx * .13) % 1;
          const size = .036 + cycle * .085;
          this.pose.position.set(
            fx + cycle * .26 + Math.sin(this.elapsed * 1.4 + p) * .05 * cycle,
            fy + cycle * 1.05,
            fz - cycle * .14 + Math.cos(this.elapsed * 1.1 + p) * .04 * cycle,
          );
          this.pose.rotation.set(cycle * 2, this.elapsed * .6 + p, 0);
          this.pose.scale.set(size, size * .82, size).multiplyScalar(Math.sin(cycle * Math.PI));
          this.pose.updateMatrix();
          this.kilnSmoke.setMatrixAt(idx++, this.pose.matrix);
        }
      }
      this.kilnSmoke.count = idx;
      this.kilnSmoke.instanceMatrix.needsUpdate = true;
    } else {
      this.kilnSmoke.count = 0;
    }
    for (const [id,entry] of this.structures) {
      if (present.has(id)) continue;
      releaseSceneObject(entry.group);
      this.structures.delete(id);
    }
  }

  emit(cell, slot) {
    for (let i=0; i<6; i++) {
      const a = seedAt(cell.q+i*4,cell.r+i*3)*turn;
      this.hits.push({ cell,slot, dx:Math.cos(a)*(.36+i*.07), dz:Math.sin(a)*(.26+i*.04),
        speed:.9+i*.10, started:this.elapsed, size:.025+.004*i, angle:a });
    }
    if (this.hits.length > 18) this.hits.splice(0,this.hits.length-18);
  }

  updateEffects(state, player, wet) {
    const work = state.work;
    if (work && Number.isInteger(work.q) && Number.isInteger(work.r)) {
      const cell = this.getCell(work.q,work.r);
      const progress = work.progress ?? 0;
      const step = Math.floor(progress*4);
      const stepId = work.kind+'/'+key(work.q,work.r)+'/'+step;
      if (step > 0 && this.previousWork !== stepId && !this.reduced.matches)
        this.emit(cell,Math.abs(cell.resource));
      this.previousWork = stepId;
    } else this.previousWork = null;
    for (let i=this.falls.length-1; i>=0; i--) {
      const fall = this.falls[i], age = this.elapsed-fall.started;
      if (age > 1.12) {
        fall.pivot.removeFromParent();
        this.falls.splice(i,1);
        continue;
      }
      const pitch = Math.min(1,Math.max(0,age/.76));
      fall.body.rotation.x = Math.sin(pitch*Math.PI*.5)**2 * 1.51;
      fall.pivot.position.y = fall.cell.height-Math.max(0,age-.80)*1.82;
      if (pitch >= .84 && !fall.hit) { fall.hit = true; this.emit(fall.cell,1); }
    }
    this.hits = this.hits.filter(hit => this.elapsed-hit.started < .54);
    this.chips.count = this.hits.length;
    for (const [i,hit] of this.hits.entries()) {
      const age = this.elapsed-hit.started;
      const {x,z,height} = hit.cell;
      const chipY = Math.max(.028,.10+age*hit.speed-2.9*age*age);
      const size = hit.size*(1-age/.59);
      this.pose.position.set(x+hit.dx*age,height+chipY,z+hit.dz*age);
      this.pose.rotation.set(age*9+hit.angle,age*8,age*11);
      this.pose.scale.set(size,size,size);
      this.pose.updateMatrix();
      this.chips.setMatrixAt(i,this.pose.matrix);
      this.chips.setColorAt(i,tint.set(effectColors[hit.slot] ?? effectColors[0]));
    }
    if (this.hits.length) {
      this.chips.instanceMatrix.needsUpdate = true;
      this.chips.instanceColor.needsUpdate = true;
    }
    if (wet && player.speed > .25 && this.elapsed >= this.nextWake && !this.reduced.matches) {
      const next = this.wakePool.reduce((old,wake) => wake.started < old.started ? wake : old);
      next.started = this.elapsed;
      next.wake.position.set(player.x,waterSurface+.017,player.z);
      this.nextWake = this.elapsed+.20;
    }
    for (const {wake,started} of this.wakePool) {
      const age = this.elapsed-started;
      wake.visible = age <= .70;
      if (!wake.visible) continue;
      const width = .16+.45*age;
      wake.scale.set(width,1,width*.85);
      wake.material.opacity = .24*(1-age/.72);
    }
  }

  updateMarks(state, player) {
    const mark = (ring, target) => {
      if (!target || target.kind === 'deck' || target.kind === 'caravan-fixture' ||
        !Number.isInteger(target.q) || !Number.isInteger(target.r)) return ring.set(null);
      const cell = this.getCell(target.q,target.r);
      ring.set(cell.biome===7 ? null : { x:cell.x,z:cell.z,radius:radius*.92,floor:waterSurface });
    };
    mark(this.hoverMark,this.placement ? null : this.hover);
    mark(this.selectMark,this.selected);
    mark(this.buildMark,this.placement?.valid ? this.placement : null);
    mark(this.denialMark,this.placement && !this.placement.valid ? this.placement : null);
    this.land.userData.grid.value = this.placement || this.grid ? .49 : .20;
    const caravan = state.caravan?.aboard ? state.caravan : null;
    const route = (caravan ? caravan.route : state.route) ?? [];
    const routeKey = (caravan?.mode ?? 'walk')+'/'+route.join(',');
    this.route.visible = route.length > 0;
    if (routeKey === this.lastRoute) return;
    this.lastRoute = routeKey;
    const positions = [];
    if (route.length) positions.push(new T.Vector3(player.x,Math.max(.040,player.y+.058),player.z));
    for (let i=0; i+1<route.length; i+=2) {
      const cell = this.getCell(route[i],route[i+1]);
      positions.push(new T.Vector3(cell.x,Math.max(.040,cell.height+.060),cell.z));
    }
    this.route.geometry.dispose();
    this.route.geometry = new T.BufferGeometry().setFromPoints(positions);
    if (positions.length > 1) this.route.computeLineDistances();
  }

  resize() {
    const width = this.canvas.clientWidth, height = this.canvas.clientHeight;
    const ratio = Math.min(devicePixelRatio,1.5);
    if (!width || !height || width===this.width && height===this.height && ratio===this.ratio) return;
    Object.assign(this,{width,height,ratio});
    this.renderer.setPixelRatio(ratio);
    this.renderer.setSize(width,height,false);
    this.camera.aspect = width/height;
    this.camera.updateProjectionMatrix();
  }

  orbit(dx,dy) {
    this.bearing -= dx*.0085;
    this.pitch = T.MathUtils.clamp(this.pitch+dy*.0062,.52,1.43);
  }

  zoom(delta) {
    this.distance = T.MathUtils.clamp(this.distance*Math.exp(delta*.0012),7.4,31.2);
  }

  direction(x,z) {
    const a = this.cameraBearing, c = Math.cos(a), s = Math.sin(a);
    return [x*c+z*s,-x*s+z*c];
  }

  projectPoint(x,y,z) {
    const projected = this.point.set(x,y,z).project(this.camera);
    const rect = this.canvas.getBoundingClientRect();
    return [rect.left+(projected.x+1)*rect.width/2,rect.top+(1-projected.y)*rect.height/2];
  }

  project(q,r,lift=0) {
    const cell = this.getCell(q,r);
    return this.projectPoint(cell.x,Math.max(0,cell.height)+lift,cell.z);
  }

  projectBoat(lift=.24) {
    if (!this.punt.root.visible) return null;
    const {x,y,z} = this.punt.root.position;
    return this.projectPoint(x,y+lift,z);
  }

  projectCaravan(lift=.8) {
    if (!this.caravan.root.visible) return null;
    const {x,y,z} = this.caravan.exteriorPosition(lift,this.caravanAnchor);
    return this.projectPoint(x,y,z);
  }

  projectCaravanDeck(deckX,deckZ,lift=.008) {
    if (!this.caravan.root.visible) return null;
    const {x,y,z} = this.caravan.deckPosition(deckX,deckZ,lift,this.caravanAnchor);
    return this.projectPoint(x,y,z);
  }

  pick(clientX,clientY) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height || clientX<rect.left || clientX>rect.right || clientY<rect.top || clientY>rect.bottom)
      return null;
    this.ndc.set(2*(clientX-rect.left)/rect.width-1,1-2*(clientY-rect.top)/rect.height);
    this.ray.setFromCamera(this.ndc,this.camera);
    const objects = [];
    for (const {group,land} of this.chunks.values()) {
      objects.push(land);
      for (const mesh of group.children) if (mesh.userData.targets) objects.push(mesh);
    }
    for (const {group} of this.structures.values()) {
      group.traverseVisible(mesh => {
        if (!mesh.isMesh) return;
        mesh.userData.target = group.userData.target;
        objects.push(mesh);
      });
    }
    if (this.punt.root.visible) objects.push(this.punt.hull);
    const caravanMeshes = this.caravan.pickables();
    const hit = this.ray.intersectObjects([...objects,...caravanMeshes],false)[0];
    if (!hit) return null;
    if (caravanMeshes.includes(hit.object)) return this.caravan.describeIntersection(hit);
    const target = hit.object.userData.targets?.[hit.instanceId] ?? hit.object.userData.target;
    if (hit.object === this.punt.hull && target) return {q:target.q,r:target.r,kind:'boat'};
    if (target) return {q:target.q,r:target.r};
    if (hit.point.y < waterSurface) {
      const surface = this.ray.ray.intersectPlane(waterPlane,this.point);
      if (surface && this.heightAt(surface.x,surface.z) <= -.006) return hexAt(surface.x,surface.z);
    }
    return hexAt(hit.point.x,hit.point.z);
  }

  render(state, dt=0) {
    if (!state) return;
    if (state.seed !== this.seed) { this.reset(); this.seed = state.seed; }
    const player = state.player ?? state;
    const { x,z,q,r,facing=0,speed=0 } = player;
    const y = this.heightAt(x,z);
    dt = Math.min(.10,Math.max(0,dt));
    this.elapsed += dt;
    this.water.uniforms.elapsed.value = this.reduced.matches ? 0 : this.elapsed;
    this.resize();
    this.setTrails(state.placements ?? []);
    const caravan = state.caravan;
    const inCabin = !!(caravan?.exists && caravan.aboard);
    this.updateChunks(inCabin ? caravan.q : q,inCabin ? caravan.r : r,state.terrainRevision ?? state.worldRevision ?? 0);
    this.updateStructures(state,dt);
    this.caravan.sync(caravan,dt,{voyage:state.voyage,crew:state.crew,heightAt:(px,pz)=>this.heightAt(px,pz),
      reducedMotion:this.reduced.matches,snap:this.firstFrame,terrainRevision:state.terrainRevision,
      focus:Number.isInteger(this.hover?.deckX) ? this.hover : this.selected});
    const boat = state.boat;
    this.punt.sync(boat,dt,{reducedMotion:this.reduced.matches,snap:this.firstFrame});
    this.punt.hull.userData.target = this.punt.root.visible ? {q:boat.q,r:boat.r} : null;
    const aboard = this.punt.root.visible && boat.aboard;
    this.updateEffects(state,player,!inCabin && !aboard && y<-.026);
    this.updateMarks(state,inCabin ? this.caravan.root.position : {x,y,z});

    const heading = inCabin ? this.caravan.facing : aboard ? this.punt.root.rotation.y : facing;
    const angular = heading-this.hero.rotation.y;
    this.hero.rotation.y += Math.atan2(Math.sin(angular),Math.cos(angular))*(this.firstFrame?1:ease(17,dt));
    if (inCabin) this.caravan.travelerPosition(this.hero.position);
    else if (aboard) this.punt.deckPosition(this.hero.position);
    else this.hero.position.set(x,y,z);
    if (!this.reduced.matches && !inCabin && !aboard && this.lastHeroPos) {
      const moved = Math.hypot(x - this.lastHeroPos.x, z - this.lastHeroPos.z);
      if (moved > .006 && moved < 1.5) {
        const grade = T.MathUtils.clamp((y - this.lastHeroPos.y) / moved, -.35, .35);
        this.heroSlope = T.MathUtils.damp(this.heroSlope, grade, 10, dt);
      } else {
        this.heroSlope = T.MathUtils.damp(this.heroSlope, 0, 8, dt);
      }
    } else {
      this.heroSlope = 0;
    }
    this.lastHeroPos = inCabin || aboard ? null : { x, y, z };
    const work = state.work;
    const walking = inCabin ? this.caravan.walking : speed;
    const pose = inCabin ? (walking>.13 ? 'walk' : 'idle') : aboard ? (work?.kind === 'fish' ? 'work' : 'idle') : work && speed<.13 ? 'work' :
      speed>3.38 && y>=-.026 ? 'run' : speed>.13 ? 'walk' : 'idle';
    let held = 0;
    if (this.tool) {
      const resource = work?.kind === 'gather' ? Math.abs(this.getCell(work.q,work.r).resource) : 0;
      held = resource === 1 ? 1 : resource === 2 || resource === 4 || resource === 5 || work?.kind === 'grade' ? 2 :
        resource === 3 || work?.kind === 'harvest' ? 3 : 0;
      this.tool.show(inCabin || aboard ? 0 : held);
    }
    this._heroExtras.reduced = this.reduced.matches;
    this._heroExtras.waterDepth = !inCabin && !aboard && y < -.01 ? Math.min(.36, -y) : 0;
    this._heroExtras.slope = this.heroSlope;
    this._heroExtras.boatMotion = aboard ? this.punt.motion : 0;
    this._heroExtras.conversing = !!(state.dialogue || state.market);
    this._heroExtras.workStyle = aboard && work?.kind !== 'fish' ? 'punt' :
      pose === 'work' ? (held === 1 || work?.kind === 'build' ? 'chop' : held === 2 ? 'mine' :
        held === 3 || work?.kind === 'fish' ? 'reap' : work?.kind === 'craft' ? 'knead' : null) : null;
    if (this.nearestNpc && !inCabin && !aboard) {
      this._heroExtras.lookTarget.x = this.nearestNpc.x;
      this._heroExtras.lookTarget.y = this.nearestNpc.y + 1.25;
      this._heroExtras.lookTarget.z = this.nearestNpc.z;
      this._heroExtras.lookAt = this._heroExtras.lookTarget;
    } else {
      this._heroExtras.lookAt = null;
    }
    this.hero.userData.animate?.(pose,dt,work?.progress,Math.max(.52,Math.min(1.4,walking/2.65)),this._heroExtras);
    this.footShade.position.set(x,y+.024,z);
    this.footShade.visible = !inCabin && !aboard && y>=-.026;
    const blend = this.firstFrame ? 1 : ease(11,dt);
    this.cameraBearing += (this.bearing-this.cameraBearing)*blend;
    const pitch = Math.max(this.pitch,inCabin ? .90 : .78+T.MathUtils.smoothstep(this.distance,17,31)*.45);
    this.cameraPitch += (pitch-this.cameraPitch)*blend;
    const narrow = 1-T.MathUtils.smoothstep(this.camera.aspect,.52,1.06);
    const desiredDistance = this.distance*(inCabin ? .73 : 1)*(1+narrow*(inCabin ? .38 : .19));
    this.cameraDistance += (desiredDistance-this.cameraDistance)*blend;
    const lead = this.reduced.matches || inCabin ? 0 : Math.min(.48,speed*.103);
    const surface = inCabin ? this.caravan.root.position.y : aboard ? waterSurface : y;
    if (inCabin) {
      this.caravan.deckPosition(0,0,.28,this.goal);
      this.goal.x += .23*(this.hero.position.x-this.goal.x);
      this.goal.z += .23*(this.hero.position.z-this.goal.z);
    } else this.goal.set(x+Math.sin(heading)*lead,Math.max(surface,-.10)+.70,z+Math.cos(heading)*lead);
    followAxis(this.target,this.velocity,this.previous,this.goal,this.firstFrame?0:dt);
    const groundRadius = this.cameraDistance*Math.cos(this.cameraPitch);
    this.camera.position.set(this.target.x+Math.sin(this.cameraBearing)*groundRadius,
      this.target.y+Math.sin(this.cameraPitch)*this.cameraDistance,
      this.target.z+Math.cos(this.cameraBearing)*groundRadius);
    this.camera.lookAt(this.target);
    const sunAngle = ((state.hour ?? 8) - 6) / 24 * turn;
    const day = T.MathUtils.smoothstep(Math.sin(sunAngle), -.21, .40);
    this.ambient.intensity = .91 + day * 1.08;
    this.sun.intensity = .43 + day * 1.89;
    this.scene.background.copy(duskSky).lerp(daySky,day);
    this.scene.fog.color.copy(this.scene.background);
    this.water.uniforms.horizon.value.copy(this.scene.background);
    const lightX = inCabin ? this.caravan.root.position.x : x;
    const lightZ = inCabin ? this.caravan.root.position.z : z;
    this.sun.target.position.set(lightX,surface,lightZ);
    this.sun.position.set(lightX-7.5,surface+13,lightZ+5.3);
    this.firstFrame = false;
    this.renderer.render(this.scene,this.camera);
  }
}
