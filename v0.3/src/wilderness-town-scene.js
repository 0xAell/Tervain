import * as T from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { paintGeometry } from './art.js';
import { Models, beam, box, lantern, part } from './models.js';
import { makeDraftAnimal } from './wilderness-interior.js';

const slots = {
  reeve: { url: 'models/reeve.glb', height: 1.67, clips: { idle: 'Idle', work: 'Work', talk: 'Point' } },
  ferryman: { url: 'models/ferryman.glb', height: 1.64, clips: { idle: 'Idle', talk: 'Point' } },
  'campaign-edda': { url: 'models/campaign-edda.glb', height: 1.68, clips: { idle: 'Idle', talk: 'Point' } },
  'campaign-darin': { url: 'models/campaign-darin.glb', height: 1.74, clips: { idle: 'Idle', talk: 'Point' } },
  'campaign-joss': { url: 'models/campaign-joss.glb', height: 1.63, clips: { idle: 'Idle', talk: 'Point' } },
};
const faces = { joren: 'reeve', asha: 'campaign-edda', hesta: 'campaign-darin', leda: 'ferryman', ori: 'campaign-joss', sana: 'campaign-edda' };
const rough = new T.IcosahedronGeometry(1, 0);
const drum = new T.CylinderGeometry(.28, .27, .08, 10);
const shopPitches = { sawmill: .06, forge: -.16, loom: .14, wainwright: .32 };

function bakeFixtures(root) {
  const groups = new Map();
  for (const object of [...root.children]) {
    if (!object.isMesh || !object.userData.tervainPart) continue;
    object.updateMatrix();
    const geo = object.geometry.index ? object.geometry.toNonIndexed() : object.geometry.clone();
    geo.applyMatrix4(object.matrix);
    geo.deleteAttribute('uv');
    paintGeometry(geo, object.material.userData.swatch);
    const parts = groups.get(object.material) ?? [];
    parts.push(geo);
    groups.set(object.material, parts);
    object.removeFromParent();
  }
  for (const [material, parts] of groups) {
    const mesh = new T.Mesh(mergeGeometries(parts), material);
    mesh.geometry.userData.greybankOwned = true;
    mesh.castShadow = mesh.receiveShadow = true;
    root.add(mesh);
    for (const geo of parts) geo.dispose();
  }
}

function foundation(root, color = 'Stone') {
  box(root, color, 0, .045, 0, .80, .09, .80);
  for (let i = 0; i < 5; i++) box(root, 'WoodDark', -.32 + i * .16, .105, .015, .146, .043, .76);
}

function awning(root, cloth, y = 1.48) {
  for (const x of [-.35, .35]) for (const z of [-.30, .30]) {
    beam(root, 'WoodDark', [x, .105, z], [x, y, z], .053);
  }
  box(root, cloth, 0, y, -.01, .86, .05, .76).rotation.x = -.09;
  box(root, 'Linen', 0, y - .06, .375, .86, .14, .022);
  lantern(root, .31, y - .31, .34, .52);
}

function stall(root, kind) {
  foundation(root);
  const cloth = { sawmill: 'SageCloth', forge: 'IronDark', loom: 'Linen', wainwright: 'Cloak' }[kind];
  awning(root, cloth, kind === 'wainwright' ? 1.65 : kind === 'forge' ? 1.43 : 1.48);
  const table = kind === 'wainwright' ? -.21 : 0;
  for (const x of [-.23, .24]) box(root, 'WoodDark', x, .40, table, .07, .58, .09);
  box(root, 'WoodLight', 0, .71, table, .61, .10, .34);
  if (kind === 'forge') {
    for (const x of [-.18, 0, .18]) box(root, 'IronDark', x, .79, -.031, .15, .13, .21);
    box(root, 'Ember', -.18, .855, .10, .16, .02, .10);
    box(root, 'Copper', .13, .85, .02, .20, .06, .13);
  } else if (kind === 'loom') {
    for (const x of [-.2, .2]) box(root, 'WoodLight', x, .99, .01, .043, .45, .057);
    box(root, 'Linen', 0, .985, .04, .38, .36, .041);
    for (let i = 0; i < 5; i++) box(root, ['Reed', 'SageCloth'][i % 2], -.16 + .08 * i, .985, .071, .022, .325, .018);
  } else {
    for (const [i, y] of [.792, .842, .892].entries()) {
      box(root, 'WoodLight', .05 - .06 * i, y, table + .012, .45, .046, .184).rotation.y = (i - 1) * .11;
    }
    if (kind === 'wainwright') part(root, drum, 'WoodDark', .20, .37, .21, .72, .80, .72).rotation.x = Math.PI / 2;
    else box(root, 'Iron', -.22, .92, .115, .13, .24, .018);
  }
}

function stockyard(root, animals) {
  foundation(root, 'SandstoneDeep');
  for (const x of [-.35, .35]) for (const z of [-.34, .34]) box(root, 'WoodDark', x, .33, z, .066, .58, .065);
  for (const edge of [-.35, .35]) for (const y of [.35, .54])
    box(root, 'WoodLight', edge, y, 0, .041, .071, .71);
  box(root, 'Thatch', 0, .145, -.22, .55, .10, .27);
  for (let i = 0; i < 2 - animals; i++) {
    const { animal } = makeDraftAnimal(root, false, i ? 'Leather' : undefined);
    animal.position.set(i * .32 - .16, .10, -.10);
    animal.rotation.y = Math.PI / 1.22;
    animal.scale.setScalar(.31);
  }
}

function projectYard(root) {
  foundation(root);
  for (const z of [-.29, .29]) {
    const wall = box(root, 'WoodLight', 0, .24, z, .73, .16, .14);
    wall.rotation.y = z > 0 ? -.08 : .11;
    for (const x of [-.30, .30]) box(root, 'WoodDark', x, .32, z, .07, .44, .075);
  }
  box(root, 'Linen', -.17, .23, .11, .29, .13, .28);
  lantern(root, .32, .49, .30, .5);
}

function plasterHouse(root, tint, roof, width, length, roofY) {
  const lower = roofY - .06;
  box(root, 'Stone', 0, .12, 0, width - .06, .24, length - .08);
  box(root, tint, 0, lower / 2, 0, width - .14, lower, length - .16);
  const slope = .48;
  for (const side of [-1, 1]) {
    const panel = box(root, roof, side * width * .25, roofY + width * .105, 0,
      width * .61, .10, length + .045);
    panel.rotation.z = -side * slope;
  }
  box(root, 'WoodDark', 0, .55, (length - .15) / 2, .35, .85, .044);
  for (const side of [-1, 1]) {
    box(root, 'WoodDark', side * (width - .25) * .50, lower / 2, (length - .12) / 2, .056, lower, .04);
    if (width > .9) box(root, 'Window', side * .315, .84, (length - .15) / 2 + .012, .22, .25, .045);
  }
  box(root, 'Stone', width * .28, roofY + .29, -.24, .21, .50, .22);
  box(root, 'Stone', width * .28, roofY + .57, -.24, .27, .075, .27);
  lantern(root, .24, 1.12, (length - .10) / 2 + .07, .6);
}

function trailMarker(root, id) {
  if (id === 'wake-tower') {
    for (let i = 0; i < 5; i++) {
      box(root, i % 2 ? 'Stone' : 'SandstoneDeep', 0, .12 + i * .22, 0, .47 - i * .038, .22, .52 - i * .045).rotation.y = i * .1;
    }
    beam(root, 'WoodDark', [-.14, 1.2, -.09], [-.14, 1.79, -.09], .043);
    box(root, 'SageCloth', .08, 1.6, -.09, .41, .25, .022);
  } else {
    for (let i = 0; i < 4; i++) {
      part(root, rough, i % 2 ? 'Stone' : 'Sandstone', 0, .16 + i * .145, 0, .39 - i * .068, .20, .31 - i * .05).rotation.y = i;
    }
    if (id === 'red-nail') beam(root, 'Copper', [0, .53, 0], [.12, .95, -.08], .05);
    else box(root, 'WoodDark', 0, .73, 0, .27, .12, .19).rotation.x = -.4;
  }
}
function actorFallback() {
  const root = new T.Group();
  for (const x of [-.104, .104]) box(root, 'WoodDark', x, .25, 0, .128, .50, .18);
  part(root, rough, 'Cloak', 0, .82, 0, .26, .39, .19);
  part(root, rough, 'Linen', 0, 1.245, .032, .17, .21, .16);
  bakeFixtures(root);
  return root;
}

export class GreybankScenery {
  constructor(scene, getCell) {
    this.getCell = getCell;
    this.root = new T.Group();
    scene.add(this.root);
    this.static = new T.Group();
    this.root.add(this.static);
    this.models = new Models(slots);
    this.actors = new Map();
    this.nodes = new Map();
    this.models.load().then(() => {
      this.ready = true;
      for (const [id, actor] of this.actors) {
        actor.remove(actor.children[0]);
        actor.add(this.makeActor(id));
      }
    });
  }

  makeActor(id) {
    const model = this.ready ? this.models.make(faces[id], { animated: true, tracked: false }) : actorFallback();
    model.scale.setScalar(.77);
    return model;
  }

  actor(id, at, dt, dialogue, offsetX = 0, offsetZ = 0) {
    let holder = this.actors.get(id);
    if (!holder) {
      holder = new T.Group();
      holder.add(this.makeActor(id));
      this.root.add(holder);
      this.actors.set(id, holder);
    }
    holder.visible = true;
    holder.position.set(at.x + offsetX, at.height, at.z + offsetZ);
    holder.rotation.y = -.35;
    holder.userData.targetCell = { q: at.q, r: at.r, person: id };
    holder.children[0].userData.animate?.(dialogue ? 'talk' : 'idle', dt);
  }

  rebuild(town, crew) {
    // All placed props share the terrain's authoritative hex-to-world origin.
    this.static.traverse(object => {
      if (object.isMesh && object.geometry.userData.greybankOwned) object.geometry.dispose();
    });
    this.static.clear();
    this.nodes.clear();
    for (const site of town.sites) {
      const model = new T.Group();
      const cell = this.getCell(site.q, site.r);
      model.position.set(cell.x, cell.height, cell.z);
      model.userData.targetCell = { q: site.q, r: site.r, site: site.id };
      if (site.kind === 'reeve') {
        box(model, 'Stone', 0, .07, -.12, .80, .14, .66);
        beam(model, 'WoodDark', [.25, .10, -.31], [.25, 1.46, -.31], .08);
        box(model, 'SageCloth', .1, 1.24, -.31, .34, .55, .02);
        lantern(model, .25, .89, -.23, .63);
      } else if (site.kind === 'stockyard') stockyard(model, town.animals.length);
      else if (site.kind === 'yard') {
        if (!town.caravanReady) projectYard(model);
        else box(model, 'Sandstone', 0, .047, 0, .74, .06, .76);
      }
      else {
        stall(model, site.kind);
        model.rotation.y = shopPitches[site.kind];
      }
      bakeFixtures(model);
      this.static.add(model);
    }
    for (const [q, r, w, d, tint, roof, y] of [
      [-5.5, -.5, 1.40, 1.22, 'Linen', 'Cloak', 1.38],
      [4.5, -4.5, 1.45, 1.36, 'Linen', 'WoodDark', 1.58],
      [.5, 5.5, 1.34, 1.25, 'Wood', 'RoofMoss', 1.22],
    ]) {
      const anchor = this.getCell(Math.round(q), Math.round(r));
      const model = new T.Group();
      model.position.set((q + r / 2) * Math.sqrt(3) * .56, anchor.height, r * .84);
      plasterHouse(model, tint, roof, w, d, y);
      bakeFixtures(model);
      this.static.add(model);
    }
    for (const wonder of crew?.wonders ?? []) {
      const model = new T.Group();
      const cell = this.getCell(wonder.q, wonder.r);
      model.position.set(cell.x, cell.height, cell.z);
      model.userData.targetCell = { q: wonder.q, r: wonder.r, wonder: wonder.id };
      trailMarker(model, wonder.id);
      this.nodes.set(wonder.id, model);
      bakeFixtures(model);
      this.static.add(model);
    }
  }

  sync(state, dt) {
    this.root.visible = !!state.town;
    if (!state.town) return;
    const { town, crew } = state;
    const key = [state.seed, town.animals.length, town.caravanReady, (crew?.wonders ?? []).map(w => w.q + '/' + w.r)].join('|');
    if (key !== this.key) {
      this.key = key;
      this.rebuild(town, crew);
    }
    for (const actor of this.actors.values()) actor.visible = false;
    for (const site of town.sites)
      if (faces[site.id]) {
        const offset = site.id === 'asha' ? [.48, .41] : site.id === 'hesta' ? [-.31, .45] : [-.03, .22];
        this.actor(site.id, this.getCell(site.q, site.r), dt, town.dialogue?.site === site.id, ...offset);
      }
    for (const person of crew?.people ?? [])
      if (person.present) this.actor(person.id, person, dt, crew.dialogue?.id === person.id);
  }

  pickInto(objects) {
    if (!this.root.visible) return;
    this.root.traverseVisible(object => {
      if (!object.isMesh) return;
      let owner = object;
      while (owner && !owner.userData.targetCell) owner = owner.parent;
      if (!owner) return;
      object.userData.targetCell = owner.userData.targetCell;
      objects.push(object);
    });
  }
}

export function greybankRoad(q, r) {
  if (q >= -7 && q <= 8 && r === 0) return true;
  if (q >= -4 && q <= 6 && r === -1) return true;
  return (q === -3 || q === 4 || q === 0) && r >= -4 && r <= (q === 0 ? 4 : 3);
}
