import * as T from 'three';
import { paintGeometry } from './art.js';
import { beam, box, lantern, material, part } from './models.js';
import { bakeSceneObject, releaseSceneObject } from './solo-scene-assets.js';

export const caravanDeckStep = .79;
export const caravanWakeGLSL = `
uniform vec4 caravanWake;
float soloCaravanWake(vec2 p, float elapsed) {
  if (caravanWake.w <= .001) return 0.;
  vec2 axis = vec2(sin(caravanWake.z), cos(caravanWake.z));
  vec2 relative = p - caravanWake.xy;
  float aft = -dot(relative,axis) - 1.86;
  float side = abs(dot(relative,vec2(axis.y,-axis.x)));
  float distanceToFoam = abs(side-(.46+max(0.,aft)*.32));
  float width = .033 + fwidth(side)*.59 + max(aft,0.)*.039;
  float band = 1.-smoothstep(width,width+.12,distanceToFoam);
  float tail = smoothstep(.005,.27,aft)*(1.-smoothstep(.78,2.74,aft));
  float breakUp = .73+.27*sin(aft*8.2+side*11.2-elapsed*4.2);
  return caravanWake.w*.21*band*tail*breakUp;
}`;
const deckHalfWidth = 1.29;
const deckHalfLength = 2.045;
const deckColumns = 1;
const deckRows = 2;
const floor = .74;
const sea = .007;
const wagonAxles = [-1.36, 1.28];
const wheelRadius = .555;
const wheelHeight = .54;
const animalLength = 1.44;
const cylinder = new T.CylinderGeometry(1,1,1,9);
const knob = new T.IcosahedronGeometry(1,0);
const animalShape = new T.IcosahedronGeometry(1,1);
const wheelRim = new T.TorusGeometry(1,.077,5,14);
const stepRing = new T.RingGeometry(.37,.45,24).rotateX(-Math.PI/2);
const ease = (rate, dt) => 1 - Math.exp(-rate*dt);
const up = new T.Vector3(0,1,0);
const centerX = (q,r) => (q+.5*r)*Math.sqrt(3)*.56;
const centerZ = r => r*.84;
const turnToward = (from,to) => Math.atan2(Math.sin(to-from),Math.cos(to-from));
const wagonContacts = [[-1.375,-1.36],[1.375,-1.36],[-1.375,1.28],[1.375,1.28],
  [-.52,3.50],[.52,3.50],[-.52,4.53],[.52,4.53]];
const bargeContacts = [[-.91,-1.64],[.91,-1.64],[-1.22,-.45],[1.22,-.45],[-1.21,1.35],[1.21,1.35],[0,2.51]];

function positionAtBerth(view, berth, heightAt, scale) {
  const ship = view.mode === 'ship';
  const bankX = centerX(berth.q,berth.r), bankZ = centerZ(berth.r);
  const waterX = centerX(berth.waterQ,berth.waterR), waterZ = centerZ(berth.waterR);
  const normal = Math.atan2(waterX-bankX,waterZ-bankZ);
  const baseX = ship ? waterX : bankX, baseZ = ship ? waterZ : bankZ;
  const direction = ship ? 1 : -1;
  let best = {score:Infinity,x:baseX,z:baseZ,facing:view.facing};
  for (const tangent of [normal-Math.PI/2,normal+Math.PI/2]) {
    for (const angle of [0,-.26,.26,-.48,.48]) {
      const facing = tangent+angle;
      const c = Math.cos(facing), s = Math.sin(facing);
      for (const offset of ship ? [0,.31,.62,.93,1.24] : [0,.35,.70,1.05,1.40,1.75]) {
        const x = baseX + direction*offset*Math.sin(normal);
        const z = baseZ + direction*offset*Math.cos(normal);
        let score = offset*.35 + Math.abs(turnToward(view.facing,facing))*.10 + Math.abs(angle)*.38;
        const floorY = heightAt(x,z);
        for (const [dx,dz] of ship ? bargeContacts : wagonContacts) {
          const f = heightAt(x+scale*(dx*c+dz*s),z+scale*(-dx*s+dz*c));
          score += ship ? 9*Math.max(0,f+.10) : 10*Math.max(0,.05-f)+.35*Math.abs(f-floorY);
        }
        if (score < best.score) best = {score,x,z,facing};
      }
    }
  }
  return best;
}
const tau = Math.PI*2;

function group(parent, name, x = 0, y = 0, z = 0) {
  const result = new T.Group();
  result.name = name;
  result.position.set(x,y,z);
  parent.add(result);
  return result;
}

function boardHull(parent, front, aft, span, keel, bulwark, tone) {
  const stations = [
    [aft, .61, .135], [aft*.83, .87, .023], [aft*.48, 1, -.06],
    [0, 1, -.07], [front*.52, .95, -.044], [front*.84, .67, .06], [front, .257, .265],
  ];
  const vertices = [];
  const point = (station, side, band) => {
    const [z,width,curve] = station;
    return [side*span*width*(.66+.34*band),T.MathUtils.lerp(keel + curve,bulwark+curve*.38,band),z];
  };
  const face = (p,q,r,s,side) => vertices.push(...(side > 0 ? [...p,...q,...r,...q,...s,...r] : [...p,...r,...q,...q,...r,...s]));
  for (let i=0; i<stations.length-1; i++) {
    for (const side of [-1,1]) {
      const a=stations[i], b=stations[i+1];
      face(point(a,side,0),point(a,side,1),point(b,side,0),point(b,side,1),side);
    }
  }
  for (const station of [stations[0],stations.at(-1)]) {
    face(point(station,-1,0),point(station,1,0),point(station,-1,1),point(station,1,1),Math.sign(station[0]));
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position',new T.Float32BufferAttribute(vertices,3));
  geometry.computeVertexNormals();
  paintGeometry(geometry,tone);
  geometry.userData.soloOwned = true;
  const hull = new T.Mesh(geometry,material(tone));
  hull.castShadow = hull.receiveShadow = true;
  parent.add(hull);
}

function buildDeck(parent) {
  const deck = group(parent,'Larch floor and threshold');
  box(deck,'WoodDark',0,floor-.111,0,deckHalfWidth*2,.16,deckHalfLength*2);
  const boards = ['WoodLight','Driftwood','WoodLight','Wood','WoodLight'];
  for (let row=0; row<16; row++) {
    const z = (row-7.5)*.253;
    box(deck,boards[(row*7)%boards.length],0,floor-.030,z,2.443,.066,.248);
  }
  for (const side of [-1,1]) {
    box(deck,'WoodDark',side*1.255,floor+.040,0,.082,.109,4.089);
    for (const z of [-1.94,-.97,.97,1.94])
      box(deck,'IronDark',side*1.255,floor+.109,z,.084,.029,.064);
  }
  for (const z of [-2.023,2.023]) box(deck,'WoodDark',0,floor+.050,z,2.45,.113,.112);
  bakeSceneObject(deck);
  return deck;
}

function buildRails(parent) {
  const rails = group(parent,'Low deck rails');
  for (const side of [-1,1]) {
    for (const z of [-1.98,-.95,.74,1.98])
      box(rails,'WoodDark',side*1.233,floor+.183,z,.120,.365,.105);
    const openings = side > 0 ? [[-1.98,-.90],[.18,1.98]] : [[-1.98,1.98]];
    for (const [start,end] of openings) {
      beam(rails,'Wood',[side*1.239,floor+.283,start],[side*1.239,floor+.283,end],.071,.067);
      beam(rails,'WoodLight',[side*1.238,floor+.374,start],[side*1.238,floor+.374,end],.091,.077);
    }
  }
  for (const z of [-1.998,1.998])
    box(rails,'WoodLight',0,floor+.37,z,2.41,.071,.082);
  bakeSceneObject(rails);
}

function buildCover(parent) {
  const cover = group(parent,'River indigo caravan awning');
  const rails = [
    [-2.00,1.06],[-1.03,1.13],[.22,1.22],[1.33,1.04],
  ];
  const edge = floor+1.67;
  const line = [
    [-1.25,edge],[-1.145,edge+.25],[-.75,edge+.51],[-.32,edge+.66],
    [.32,edge+.66],[.75,edge+.51],[1.145,edge+.25],[1.25,edge],
  ];
  for (const [z,shade] of rails) {
    for (const side of [-1,1])
      beam(cover,'WoodDark',[side*1.235,floor+.29,z],[side*1.23,edge+.043,z],.069,.079);
    for (let i=0;i<line.length-1;i++)
      beam(cover,'WoodLight',[...line[i],z],[...line[i+1],z],.048*shade,.051);
  }
  for (let i=0;i<line.length-1;i++) {
    for (let j=0;j<rails.length-1;j++) {
      const a=line[i], b=line[i+1], m=(rails[j][0]+rails[j+1][0])*.5;
      const dye = i === 0 || i === line.length-2 ? 'SageCloth' : j === 0 && (i === 2 || i === 4) ? 'ClothBlue' :
        i % 3 === 1 ? 'SageCloth' : 'Cloak';
      const sheet = box(cover,dye,(a[0]+b[0])*.5,(a[1]+b[1])*.5+.019,m,
        Math.hypot(b[0]-a[0],b[1]-a[1])+.010,.038,rails[j+1][0]-rails[j][0]-.012);
      sheet.rotation.z = Math.atan2(b[1]-a[1],b[0]-a[0]);
    }
  }
  for (const side of [-1,1]) {
    const x = side*1.248;
    box(cover,'SageCloth',x,edge-.067,-.335,.051,.147,3.321);
    box(cover,'Ochre',x,edge-.137,-.335,.057,.023,3.335);
  }
  for (const z of [-2.004,1.333]) {
    for (const side of [-1,1]) {
      const tip = side*.891;
      box(cover,'Canvas',tip,edge-.222,z,.547,.437,.048).rotation.z = side*.102;
      beam(cover,'Rope',[side*.711,edge-.379,z+Math.sign(z)*.03],[side*1.12,edge-.398,z+Math.sign(z)*.03],.026);
    }
  }
  bakeSceneObject(cover);
  return cover;
}

function buildWheel(parent,x,y,z) {
  const wrap = group(parent,'Spoked larch wheel',x,y,z);
  part(wrap,wheelRim,'IronDark',0,0,0,wheelRadius,wheelRadius,.16).rotation.y = Math.PI/2;
  part(wrap,wheelRim,'Wood',0,0,0,wheelRadius*.941,wheelRadius*.941,.27).rotation.y = Math.PI/2;
  for (let i=0; i<8; i++) {
    const a = i * tau / 8;
    beam(wrap,i%3 ? 'WoodDark' : 'Wood',[0,0,0],[0,Math.sin(a)*.499,Math.cos(a)*.499],.055,.064);
  }
  part(wrap,cylinder,'WoodLight',0,0,0,.144,.142,.145).rotation.z = Math.PI/2;
  part(wrap,cylinder,'Gold',Math.sign(x)*.089,0,0,.097,.040,.096).rotation.z = Math.PI/2;
  bakeSceneObject(wrap);
  return wrap;
}

function buildLeg(parent,x,z,color) {
  const leg = group(parent,'Articulated hoof',x,.71,z);
  box(leg,color,0,-.215,.010,.147,.480,.155).rotation.x = z > 0 ? -.13 : .16;
  box(leg,'Leather',0,-.465,.041,.127,.137,.213).rotation.x = -.16;
  box(leg,'IronDark',0,-.536,.067,.134,.081,.188);
  bakeSceneObject(leg);
  return leg;
}

function buildOx(parent,x,z,color) {
  const rig = group(parent,'Harness ox',x,0,z);
  const body = group(rig,'Ochre coat');
  part(body,animalShape,color,0,.840,-.084,.294,.354,animalLength*.46);
  part(body,animalShape,color,0,.916,.381,.284,.327,.347);
  part(body,animalShape,'Driftwood',0,1.105,.555,.212,.288,.281).rotation.x = -.16;
  part(body,animalShape,color,0,1.169,.752,.237,.249,.313).rotation.x = .19;
  part(body,animalShape,'Canvas',0,1.074,.964,.195,.155,.155);
  for (const side of [-1,1]) {
    part(body,knob,'IronDark',side*.186,1.232,.815,.026,.031,.039);
    part(body,knob,'Leather',side*.065,1.075,1.081,.031,.021,.017);
    part(body,knob,color,side*.228,1.305,.708,.116,.056,.088).rotation.z = side*.45;
    beam(body,'Linen',[side*.164,1.339,.721],[side*.280,1.414,.718],.063);
    beam(body,'Linen',[side*.278,1.412,.718],[side*.316,1.501,.713],.043);
    beam(body,'Gold',[side*.150,1.241,.904],[side*.175,1.064,1.037],.032);
  }
  box(body,'Leather',0,1.153,.492,.468,.066,.122).rotation.x = .08;
  box(body,'Gold',0,1.182,.503,.093,.044,.103);
  beam(body,'Leather',[0,.943,-.685],[0,.541,-.816],.048);
  part(body,knob,'IronDark',0,.505,-.824,.070,.119,.057);
  bakeSceneObject(body);
  const legs = [];
  for (const side of [-1,1]) for (const end of [-1,1]) legs.push(buildLeg(rig,side*.167,end*.427,color));
  return {rig,body,legs};
}

function buildDriver(parent, waterproof) {
  const figure = group(parent,'Caravan pilot',-.38,floor+.27,1.66);
  const coat = waterproof ? 'SageCloth' : 'ClothBlue';
  for (const x of [-.108,.108]) {
    beam(figure,'Leather',[x,.084,.003],[x,-.061,.260],.150,.116);
    beam(figure,'WoodDark',[x,-.061,.259],[x,-.264,.312],.109,.119);
    box(figure,'Leather',x,-.267,.365,.14,.086,.205);
  }
  part(figure,animalShape,coat,0,.318,.041,.229,.326,.159);
  box(figure,'WoodDark',0,.224,.094,.398,.053,.219);
  part(figure,animalShape,'Skin',0,.700,.086,.123,.153,.120);
  part(figure,knob,'Leather',0,.642,.169,.082,.065,.063);
  part(figure,cylinder,waterproof ? 'SageCloth' : 'Leather',0,.814,.063,.254,.036,.228);
  part(figure,cylinder,waterproof ? 'Cloak' : 'WoodDark',0,.868,.068,.138,.109,.129);
  box(figure,'Ochre',0,.514,.122,.245,.075,.036).rotation.z = -.16;
  for (const x of [-.19,.206]) {
    beam(figure,coat,[x,.474,.065],[x*1.12,.306,.247],.104);
    beam(figure,'Canvas',[x*1.12,.306,.247],[x*.65,.350,.413],.073);
    part(figure,knob,'Skin',x*.65,.350,.421,.052,.054,.058);
  }
  bakeSceneObject(figure);
  return figure;
}

function bed(root,x,z) {
  box(root,'WoodDark',x,floor+.164,z,.506,.301,.739);
  box(root,'WoodLight',x,floor+.309,z,.547,.086,.779);
  box(root,'Linen',x,floor+.371,z,.447,.079,.678);
  box(root,'SageCloth',x,floor+.422,z-.128,.435,.063,.359);
  box(root,'ClothBlue',x,floor+.459,z-.239,.437,.027,.092);
  for (const sx of [-.125,.124]) {
    const pillow = part(root,animalShape,'Canvas',x+sx,floor+.446,z+.211,.112,.057,.108);
    pillow.rotation.y = sx*.61;
  }
  for (const side of [-1,1])
    box(root,'WoodDark',x+side*.23,floor+.427,z+.347,.049,.212,.044);
  box(root,'WoodLight',x,floor+.512,z+.349,.488,.044,.048);
}

function galley(root,x,z) {
  box(root,'Wood',x,floor+.260,z,.530,.5,.592);
  box(root,'StoneDark',x,floor+.523,z,.557,.082,.608);
  box(root,'Copper',x-.212,floor+.363,z-.009,.051,.207,.306);
  box(root,'IronDark',x-.243,floor+.363,z-.009,.025,.133,.242);
  box(root,'Ochre',x-.257,floor+.404,z+.060,.028,.020,.068);
  part(root,cylinder,'Iron',x+.043,floor+.626,z-.140,.130,.121,.126);
  part(root,cylinder,'Copper',x+.043,floor+.692,z-.140,.152,.048,.147);
  part(root,knob,'WoodDark',x+.044,floor+.730,z-.138,.043,.040,.043);
  box(root,'WoodLight',x-.093,floor+.579,z+.131,.274,.031,.210).rotation.y = -.15;
  for (const dx of [-.091, .035])
    part(root,knob,'Ochre',x+dx,floor+.630,z+.158,.079,.060,.055);
  beam(root,'WoodDark',[x+.139,floor+.582,z+.117],[x+.205,floor+.613,z+.242],.031);
  lantern(root,x+.207,floor+.754,z+.217,.38);
}

const cargoColors = ['Canvas','Rope','SageCloth','Clay'];
function cargo(root,x,z) {
  box(root,'WoodDark',x,floor+.202,z,.559,.396,.629);
  box(root,'Driftwood',x,floor+.417,z,.592,.068,.665);
  for (const end of [-1,1]) {
    box(root,'IronDark',x+end*.167,floor+.358,z,.049,.180,.670);
    box(root,'IronDark',x+end*.167,floor+.459,z,.050,.037,.672);
  }
  box(root,'Gold',x,floor+.346,z+.325,.066,.085,.029);
  const stock = group(root,'Cargo display',x,floor+.5,z);
  for (let i=0;i<cargoColors.length;i++) {
    const sack = group(stock,'Packed goods',i%2 ? .142 : -.128,0,Math.floor(i/2) ? -.14 : .113);
    part(sack,animalShape,cargoColors[i],0,.106,0,.124,.123,.120);
    box(sack,'Rope',0,.217,0,.045,.027,.067);
    bakeSceneObject(sack);
  }
  return stock.children;
}

function chartTable(root,x,z) {
  for (const end of [-1,1])
    box(root,'WoodDark',x+end*.178,floor+.295,z,.073,.583,.450);
  box(root,'WoodLight',x,floor+.574,z,.547,.055,.535);
  box(root,'Rope',x-.037,floor+.616,z,.346,.034,.389).rotation.y = .128;
  for (let i=0;i<7;i++) {
    const s = -.128+i*.041;
    box(root,i === 4 ? 'SlateLight' : 'Driftwood',x+s,floor+.638,z+s*.51,.025,.012,.154-i%3*.04)
      .rotation.y = -.43+i*.139;
  }
  part(root,cylinder,'Copper',x+.139,floor+.632,z+.113,.078,.041,.076);
  part(root,cylinder,'Gold',x+.139,floor+.657,z+.113,.060,.018,.058);
  box(root,'ClothBlue',x+.139,floor+.669,z+.113,.020,.009,.088).rotation.y = .81;
  lantern(root,x+.209,floor+.800,z-.190,.35);
}

function helm(root,x,z) {
  const front = z+.363;
  box(root,'WoodDark',x,floor+.185,front,.137,.373,.148);
  beam(root,'WoodLight',[x,floor+.210,front],[x,floor+.501,front-.065],.092);
  part(root,wheelRim,'Wood',x,floor+.555,front-.097,.233,.233,.233).rotation.x = -.22;
  for (let i=0;i<6;i++) {
    const a = tau*i/6;
    beam(root,i%2 ? 'WoodDark' : 'WoodLight',[x,floor+.555,front-.09],
      [x+Math.cos(a)*.250,floor+.555+Math.sin(a)*.243,front-.10-Math.sin(a)*.046],.042);
  }
  part(root,cylinder,'Gold',x,floor+.556,front-.082,.070,.042,.070).rotation.x = Math.PI/2;
}

const fixtureCells = [
  ['bed',-1,-1,bed],['galley',1,-1,galley],['storage',-1,1,cargo],['chart',1,1,chartTable],['helm',0,2,helm],
];

function buildSailFrame(parent) {
  const sail = group(parent,'Linen sail and rigging');
  const mastX = .582, mastZ = 1.59, base = floor+.23, top=4.065;
  beam(sail,'WoodDark',[mastX,base,mastZ],[mastX,top,mastZ],.103,.104);
  beam(sail,'WoodLight',[-1.56,top-.432,mastZ],[1.330,top-.115,mastZ],.071);
  for (const side of [-1,1]) {
    beam(sail,'Rope',[mastX,top-.128,mastZ],[side*1.22,floor+.327,.98],.024);
    beam(sail,'Rope',[mastX,top-.279,mastZ+.03],[side*.78,floor+.357,2.23],.019);
  }
  // Folded panels give the eased sail a shallow continuous curve.
  const folds = [[-1.48,.15],[-.947,.08],[-.382,-.018],[.181,-.094],[.720,-.081],[1.234,.004]];
  for (let i=0;i<folds.length-1;i++) {
    const [left,bendLeft] = folds[i], [right,bendRight] = folds[i+1];
    const geo = new T.PlaneGeometry(1,1,1,1);
    const position = geo.getAttribute('position');
    position.setXYZ(0,left,3.705+(left+1.48)*.092,mastZ+bendLeft);
    position.setXYZ(1,right,3.705+(right+1.48)*.092,mastZ+bendRight);
    position.setXYZ(2,left*.88,2.332+Math.abs(left)*.095,mastZ+bendLeft-.14);
    position.setXYZ(3,right*.88,2.332+Math.abs(right)*.095,mastZ+bendRight-.14);
    geo.computeVertexNormals();
    const tone = left === .181 ? 'SageCloth' : left < -.9 ? 'Canvas' : 'Linen';
    paintGeometry(geo,tone);
    geo.userData.soloOwned = true;
    const fabric = material(tone).clone();
    fabric.side = T.DoubleSide;
    fabric.userData.soloOwned = true;
    const panel = new T.Mesh(geo,fabric);
    panel.castShadow = panel.receiveShadow = true;
    sail.add(panel);
  }
  box(sail,'SageCloth',mastX-.162,top+.033,mastZ,.326,.131,.040);
  bakeSceneObject(sail);
  return sail;
}

function buildWagon(parent) {
  const wagon = group(parent,'Road undercarriage');
  const chassis = group(wagon,'Wagon frame, runners and yoke');
  for (const side of [-1,1]) {
    box(chassis,'WoodDark',side*.70,floor-.19,-.05,.158,.169,3.81);
    box(chassis,'Wood',side*1.221,floor-.111,-.025,.106,.245,3.935);
    for (const z of wagonAxles) {
      beam(chassis,'IronDark',[0,wheelHeight,z],[side*1.494,wheelHeight,z],.072);
      box(chassis,'WoodDark',side*.89,wheelHeight+.105,z,.191,.195,.153);
    }
  }
  for (const x of [-.256,.256])
    beam(chassis,'WoodLight',[x,.472,1.81],[x,.983,3.67],.095);
  beam(chassis,'WoodDark',[-.94,1.13,3.73],[.94,1.13,3.73],.118);
  for (const side of [-1,1]) {
    beam(chassis,'Leather',[side*.849,1.11,3.73],[side*.693,1.17,4.78],.032);
    beam(chassis,'Rope',[side*.76,1.096,3.71],[side*.445,1.189,4.80],.021);
  }
  box(chassis,'WoodLight',1.36,.422,-.35,.295,.076,.367);
  box(chassis,'WoodDark',1.566,.211,-.35,.233,.079,.318);
  for (const z of [-.485,-.215])
    beam(chassis,'IronDark',[1.26,.619,z],[1.609,.171,z],.036,.039);
  box(chassis,'WoodDark',-.43,floor+.185,1.681,.643,.136,.542);
  box(chassis,'WoodLight',-.43,floor+.258,1.681,.653,.062,.557);
  bakeSceneObject(chassis);
  const wheels = [];
  for (const x of [-1.375,1.375]) for (const z of wagonAxles) wheels.push(buildWheel(wagon,x,wheelHeight,z));
  const beasts = [buildOx(wagon,-.521,3.745,'Driftwood'),buildOx(wagon,.521,3.745,'Wood')];
  const driver = buildDriver(wagon,false);
  return { wagon,wheels,beasts,driver };
}

function buildStockVent(parent, side) {
  const x = side*.385;
  const vent = group(parent,'Aft livestock stall vent');
  box(vent,'WoodDark',x,.544,-2.193,.572,.405,.095);
  box(vent,'Coal',x,.565,-2.244,.442,.256,.026);
  const coat = side < 0 ? 'Driftwood' : 'Wood';
  part(vent,animalShape,coat,x,.581,-2.267,.153,.131,.021);
  part(vent,animalShape,'Canvas',x,.547,-2.287,.097,.061,.015);
  for (const sign of [-1,1]) {
    part(vent,knob,'IronDark',x+sign*.092,.608,-2.288,.018,.021,.010);
    part(vent,knob,'Leather',x+sign*.031,.552,-2.304,.015,.013,.009);
    beam(vent,'Linen',[x+sign*.089,.659,-2.266],[x+sign*.142,.680,-2.266],.031);
    beam(vent,'Linen',[x+sign*.144,.681,-2.268],[x+sign*.160,.708,-2.272],.021);
  }
  for (const dx of [-.225,-.141,.141,.225])
    box(vent,'WoodLight',x+dx,.564,-2.302,.034,.284,.038);
  box(vent,'WoodLight',x,.714,-2.246,.562,.064,.122);
  box(vent,'IronDark',x,.416,-2.249,.547,.059,.065);
  const trough = box(vent,'Wood',x,.484,-2.327,.403,.093,.129);
  trough.rotation.x = .09;
  part(vent,knob,'Thatch',x-.043,.539,-2.346,.102,.031,.064);
  part(vent,knob,'Thatch',x+.084,.530,-2.348,.090,.035,.062);
  const hangerX = x+side*.137;
  part(vent,wheelRim,'Rope',hangerX,.608,-2.294,.062,.079,.042);
  box(vent,'Leather',hangerX,.658,-2.302,.026,.112,.032).rotation.z = side*.23;
  box(vent,'Gold',hangerX,.627,-2.330,.033,.042,.016);
  bakeSceneObject(vent);
  return vent;
}

function buildShip(parent) {
  const ship = group(parent,'Shallow river barge');
  const frame = group(ship,'Barge hull and deck works');
  boardHull(frame,2.737,-2.151,1.269,-.111,.596,'WoodDark');
  boardHull(frame,2.735,-2.153,1.279,.175,.607,'Wood');
  boardHull(frame,2.741,-2.156,1.286,.406,.643,'Cloak');
  for (const side of [-1,1]) {
    beam(frame,'WoodLight',[side*.773,.666,-2.163],[side*1.275,.679,-1.758],.076);
    beam(frame,'WoodLight',[side*1.274,.685,-1.77],[side*1.278,.685,1.494],.076);
    beam(frame,'WoodLight',[side*1.275,.693,1.493],[side*.744,.730,2.283],.076);
    beam(frame,'WoodLight',[side*.735,.742,2.275],[side*.32,.802,2.728],.076);
    beam(frame,'WoodDark',[side*.47,.746,2.142],[side*.19,.809,2.650],.065);
  }
  box(frame,'WoodLight',0,.716,2.18,1.501,.074,.406);
  box(frame,'WoodLight',0,.726,2.46,.923,.072,.153);
  box(frame,'Wood',0,.753,2.607,.544,.097,.153);
  box(frame,'WoodDark',.095,.780,2.414,.109,.156,.151).rotation.z = -.05;
  box(frame,'Gold',.097,.864,2.420,.218,.058,.113);
  box(frame,'WoodDark',-.393,floor+.161,1.758,.541,.127,.456);
  box(frame,'WoodLight',-.393,floor+.232,1.758,.569,.064,.443);
  for (const side of [-1,1]) {
    lantern(frame,side*1.007,.924,-1.987,.413);
    beam(frame,'IronDark',[side*.989,.652,-1.982],[side*1.068,.920,-1.988],.063);
  }
  const tiller = group(frame,'Stern rudder',-.006,.434,-2.222);
  box(tiller,'WoodDark',0,-.278,-.025,.084,.643,.201).rotation.x = .083;
  beam(tiller,'WoodLight',[0,-.045,-.048],[0,.440,.062],.063);
  bakeSceneObject(tiller);
  bakeSceneObject(frame);
  const sail = buildSailFrame(ship);
  const driver = buildDriver(ship,true);
  const stockVents = [-1,1].map(side => buildStockVent(ship,side));
  return {ship,sail,driver,stockVents};
}

function visibleMeshes(root) {
  const meshes = [];
  root.traverseVisible(mesh => { if (mesh.isMesh) meshes.push(mesh); });
  return meshes;
}

export function makeCaravanScene(scene) {
  const root = group(scene,'Overland caravan and river barge');
  root.visible = false;
  root.scale.setScalar(.88);
  const deck = buildDeck(root);
  const rails = group(root,'Caravan deck rails');
  buildRails(rails);
  const cover = buildCover(root);
  const cabins = group(root,'Walkable cabin');
  const fixtures = new Map();
  let cargoSacks = [];
  for (const [kind, x, z, build] of fixtureCells) {
    const object = group(cabins,kind);
    const stock = build(object,x*caravanDeckStep,z*caravanDeckStep);
    if (stock) cargoSacks = stock;
    bakeSceneObject(object);
    object.traverse(mesh => {
      if (mesh.isMesh) mesh.userData.caravanFixture = {kind,x,z};
    });
    fixtures.set(kind,{x,z,object});
  }
  const rail = group(root,'Boarding lanterns');
  lantern(rail,1.225,floor+.506,.188,.482);
  lantern(rail,-1.22,floor+.477,-.94,.434);
  bakeSceneObject(rail);
  const wagon = buildWagon(root);
  const ship = buildShip(root);
  const ring = new T.Mesh(stepRing,new T.MeshBasicMaterial({
    color:'#f0d59b',transparent:true,opacity:.75,depthWrite:false,
  }));
  ring.position.y = floor+.013;
  ring.scale.set(.70,1,.70);
  ring.visible = false;
  root.add(ring);
  const deckMeshes = visibleMeshes(deck);
  const heroLocal = new T.Vector3(0,floor+.007,-2*caravanDeckStep);
  const worldPoint = new T.Vector3();
  const wakeUniform = { value: new T.Vector4() };
  let current, cabin, pace = 0, facing = 0, turn = 0, seconds = 0;
  let walking = 0, walkingAngle = 0, stepElapsed = 0, mooring, mooringKey;

  function sync(view,dt,{voyage,crew,heightAt,reducedMotion=false,snap=false,terrainRevision,focus}={}) {
    if (!view?.exists || !Number.isInteger(view.q) || !Number.isInteger(view.r)) {
      root.visible = false;
      current = null;
      cabin = false;
      pace = walking = stepElapsed = 0;
      wakeUniform.value.w = 0;
      mooring = mooringKey = null;
      return;
    }
    const delta = Math.min(.10,Math.max(0,dt ?? 0));
    const atSea = view.mode === 'ship';
    const changed = snap || !current || view.mode !== current.mode;
    const cellX = centerX(view.q,view.r), cellZ = centerZ(view.r);
    const [nextQ,nextR] = view.route ?? [];
    const hasRoute = view.travelling && Number.isInteger(nextQ) && Number.isInteger(nextR);
    const nextX = hasRoute ? centerX(nextQ,nextR) : cellX;
    const nextZ = hasRoute ? centerZ(nextR) : cellZ;
    if (changed || !current.travelling || current.q !== view.q || current.r !== view.r) stepElapsed = 0;
    else stepElapsed += delta;
    const step = hasRoute ? Math.min(1,stepElapsed/(atSea ? .95 : 1.35)) : 0;
    const berth = !view.travelling && heightAt && (voyage?.berth ?? voyage?.landings?.find(site => atSea ?
      site.waterQ === view.q && site.waterR === view.r : site.q === view.q && site.r === view.r));
    const berthKey = berth ? [view.mode,berth.id,berth.q,berth.r,terrainRevision].join(':') : null;
    if (berthKey !== mooringKey || changed) {
      mooring = berth ? positionAtBerth(view,berth,heightAt,root.scale.x) : null;
      mooringKey = berthKey;
    }
    const x = mooring?.x ?? (Number.isFinite(view.x) ? view.x : T.MathUtils.lerp(cellX,nextX,step));
    const z = mooring?.z ?? (Number.isFinite(view.z) ? view.z : T.MathUtils.lerp(cellZ,nextZ,step));
    seconds += delta;
    const desiredHeading = mooring?.facing ?? (hasRoute ? Math.atan2(nextX-cellX,nextZ-cellZ) : view.facing ?? 0);
    facing += turnToward(facing,desiredHeading) * (changed ? 1 : ease(12,delta));
    root.rotation.y = facing;
    const beforeX = root.position.x, beforeZ = root.position.z;
    const blend = changed ? 1 : ease(9,delta);
    root.position.x += (x-root.position.x)*blend;
    root.position.z += (z-root.position.z)*blend;
    const distance = changed ? 0 : Math.hypot(root.position.x-beforeX,root.position.z-beforeZ);
    pace += ((delta ? distance/delta : 0)-pace) * (changed ? 1 : ease(9,delta));
    const ground = atSea ? sea + (reducedMotion ? 0 : .018*Math.sin(seconds*2.05)) : heightAt?.(root.position.x,root.position.z) ?? 0;
    root.position.y = ground;
    wakeUniform.value.set(root.position.x,root.position.z,facing,
      atSea && !reducedMotion ? T.MathUtils.clamp(pace/3.6,0,1) : 0);
    if (atSea) {
      root.rotation.x = reducedMotion ? 0 : .009*Math.sin(seconds*1.97);
      root.rotation.z = reducedMotion ? 0 : .017*Math.sin(seconds*1.59);
    } else {
      root.rotation.x = 0;
      root.rotation.z = 0;
    }
    root.visible = true;
    cabin = !!view.aboard;
    const furnished = view.stage === 'cabin' || view.stage === 'ready';
    const fitted = view.stage !== 'frame';
    rails.visible = furnished;
    cabins.visible = furnished;
    cover.visible = furnished && !cabin;
    rail.visible = furnished;
    wagon.wagon.visible = !atSea;
    ship.ship.visible = atSea;
    ship.sail.visible = atSea && !cabin;
    const crewAtHelm = !!(voyage?.hasPilot || crew?.hasDriver);
    wagon.driver.visible = !atSea && crewAtHelm;
    ship.driver.visible = atSea && crewAtHelm;
    turn += distance/(wheelRadius*root.scale.x);
    for (const wheel of wagon.wheels) {
      wheel.visible = fitted;
      wheel.rotation.x = turn;
      if (atSea || !heightAt) continue;
      worldPoint.set(wheel.position.x,0,wheel.position.z).multiplyScalar(root.scale.x).applyAxisAngle(up,facing);
      const contact = heightAt(worldPoint.x+root.position.x,worldPoint.z+root.position.z);
      wheel.position.y = wheelHeight+T.MathUtils.clamp((contact-ground)/root.scale.y,-.105,.105);
    }
    const hitch = [view.firstHitch,view.secondHitch];
    for (const [i,vent] of ship.stockVents.entries()) vent.visible = atSea && !!hitch[i];
    for (const [i,{rig,body,legs}] of wagon.beasts.entries()) {
      rig.visible = fitted && !!hitch[i];
      if (!rig.visible || atSea) continue;
      worldPoint.set(rig.position.x,0,rig.position.z).multiplyScalar(root.scale.x).applyAxisAngle(up,facing);
      const under = heightAt?.(worldPoint.x+root.position.x,worldPoint.z+root.position.z) ?? ground;
      rig.position.y = (under-ground)/root.scale.y-.131;
      const gait = turn*2.13+i*.57;
      const stride = reducedMotion ? 0 : Math.min(.52,pace*.22);
      body.position.y = Math.abs(Math.sin(gait))*.051*stride;
      for (const [limb,leg] of legs.entries())
        leg.rotation.x = stride * Math.sin(gait+(limb === 1 || limb === 2 ? Math.PI : 0));
    }
    const deckX = (voyage?.deckX ?? view.deckX ?? 0)*caravanDeckStep;
    const deckZ = (voyage?.deckZ ?? view.deckZ ?? -2)*caravanDeckStep;
    const beforeDeckX = heroLocal.x, beforeDeckZ = heroLocal.z;
    const steps = changed || !current?.aboard ? 1 : ease(16,delta);
    heroLocal.x += (deckX-heroLocal.x)*steps;
    heroLocal.z += (deckZ-heroLocal.z)*steps;
    const dx = heroLocal.x-beforeDeckX, dz = heroLocal.z-beforeDeckZ;
    walking = changed || !current.aboard || delta === 0 ? 0 : Math.hypot(dx,dz)/delta;
    if (Number.isFinite(voyage?.deckFacing)) walkingAngle = voyage.deckFacing;
    else if (walking > .10) walkingAngle = Math.atan2(dx,dz);
    ring.visible = cabin && !!focus && Number.isInteger(focus.deckX) && Number.isInteger(focus.deckZ);
    if (ring.visible) {
      ring.position.x = focus.deckX*caravanDeckStep;
      ring.position.z = focus.deckZ*caravanDeckStep;
    }
    const packs = Math.min(cargoSacks.length,Math.ceil((view.storageUsed ?? 0)/3));
    cargoSacks.forEach((sack,index) => { sack.visible = index < packs; });
    current = {q:view.q,r:view.r,mode:view.mode,aboard:view.aboard,travelling:view.travelling};
  }

  function pickables() {
    if (!root.visible) return [];
    if (cabin) return [...deckMeshes,...visibleMeshes(cabins)];
    return visibleMeshes(root).filter(mesh => mesh !== ring);
  }

  function describeIntersection(hit) {
    if (!current) return null;
    const {q,r} = current;
    if (!cabin) return {q,r,kind:'caravan'};
    const fixture = hit.object.userData.caravanFixture;
    if (fixture) return {q,r,kind:'caravan-fixture',fixture:fixture.kind,deckX:fixture.x,deckZ:fixture.z};
    root.worldToLocal(worldPoint.copy(hit.point));
    const deckX = T.MathUtils.clamp(Math.round(worldPoint.x/caravanDeckStep),-deckColumns,deckColumns);
    const deckZ = T.MathUtils.clamp(Math.round(worldPoint.z/caravanDeckStep),-deckRows,deckRows);
    return {q,r,kind:'deck',deckX,deckZ};
  }

  function deckPosition(x,z,lift=0,target=new T.Vector3()) {
    return root.localToWorld(target.set(x*caravanDeckStep,floor+lift,z*caravanDeckStep));
  }

  function travelerPosition(target) {
    return root.localToWorld(target.copy(heroLocal));
  }

  function exteriorPosition(lift=.8,target=new T.Vector3()) {
    return root.localToWorld(target.set(0,floor+lift,0));
  }

  function dispose() {
    releaseSceneObject(root);
    ring.material.dispose();
  }

  return {root,sync,pickables,describeIntersection,deckPosition,travelerPosition,exteriorPosition,wakeUniform,dispose,
    get walking() { return walking; }, get facing() { return facing+walkingAngle; },
  };
}
