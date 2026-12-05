// Scenes laid out from the kit for the preview's overview pictures. In Rillford each piece sits on a tile centre (q, r)
// and turns in steps of 60 degrees, as pieces do on the grid. The grotto is a channel of dark water between banks of
// cave rock, after the scene that inspired the set (docs/art/vale-3d-kit.md).
import { hexCentre, hexDisk } from './kit.mjs';

const at = (q, r, y = 0) => { const [x, z] = hexCentre(q, r); return [x, y, z]; };
const piece = (id, q, r, turn = 0, extra = {}) => ({ id, at: at(q, r), turn, ...extra });

const ground = hexDisk(11).map(([q, r]) => {
  const h = Math.abs(Math.sin(q * 12.9898 + r * 78.233) * 43758.5453) % 1;
  const colour = h < 0.33 ? '#a8c86a' : h < 0.66 ? '#9fc162' : '#b1ce73';
  return [q, r, colour];
});

const wheat = [[-6, 7], [-5, 7], [-4, 7], [-7, 8], [-6, 8], [-5, 8], [-4, 8]];
const path = [[1, 2], [1, 3], [0, 4], [0, 5], [0, 6], [-1, 7], [-1, 8], [-1, 9], [2, 0], [3, 0], [4, -1], [5, -1], [6, -1], [7, -1]];
const square = [[0, 0], [1, 0], [0, 1], [1, 1], [-1, 1], [2, 1], [-1, 2], [0, 2], [2, -1], [1, -1]];

const RILLFORD = [
  { ground: true, tiles: ground },
  ...square.map(([q, r]) => piece('paving-cobble', q, r, 0, { noShadow: true })),
  ...path.map(([q, r]) => piece('paving-gravel', q, r, 0, { noShadow: true })),
  ...wheat.map(([q, r]) => piece('crop-wheat', q, r, 0, { noShadow: true })),
  piece('cottage-rillford', -1, -2, 0),
  piece('cottage-rillford', 5, -5, -60),
  piece('woodpile', -5, -1, 0),
  piece('well-accord', 0, 1, 0),
  piece('hegemony-standard', 3, -2, 0),
  piece('lantern-post', -2, 1, 0),
  piece('market-stall', 3, 2, 0),
  piece('merchant-wagon', 7, 1, 0),
  piece('crate', 5, 3, 0), piece('barrel', 6, 3, 0), piece('grain-sacks', 5, 4, 0),
  piece('signpost', 2, 4, 0),
  piece('campfire', -4, 3, 0),
  piece('bench-log', -4, 4, 0),
  piece('tent-caravan', -7, 3, 60),
  piece('workbench', -4, 0, 0),
  piece('waystone', -9, 6, 0),
  piece('fence-section', -7, 9, 0), piece('fence-section', -6, 9, 0), piece('fence-gate', -5, 9, 0), piece('fence-section', -4, 9, 0),
  piece('oak-vale', -9, -1, 0), piece('oak-vale', -7, -5, 120), piece('oak-vale-young', -10, 2, 0),
  piece('pine-deepwood', -4, -7, 0), piece('pine-deepwood', -1, -8, 60), piece('pine-deepwood-young', 1, -9, 0), piece('pine-deepwood', 3, -9, 120),
  piece('birch-strand', 9, -6, 0), piece('birch-strand', 10, -3, 60),
  piece('apple-tree', -9, 9, 0), piece('apple-tree', -2, 9, 60),
  piece('boulder-granite', 8, 4, 0), piece('rock-cluster', 10, 2, 0), piece('bush-bramble', 6, 5, 0), piece('herb-patch', 3, 6, 0),
  piece('mushroom-cluster', -8, -2, 0), piece('stump-oak', -6, -3, 0), piece('log-fallen', -2, -6, 60),
];

const place = (id, x, y, z, turn = 0, extra = {}) => ({ id, at: [x, y, z], turn, ...extra });

/** The grotto's floor: banks of cave rock either side of the channel, the channel's bed below the water. */
const grottoTiles = [];
for (let r = -12; r <= 7; r++)
  for (let q = -12; q <= 12; q++) {
    const [x, z] = hexCentre(q, r);
    if (Math.abs(x) > 7.2 || z < -13.5 || z > 7.5) continue;
    const h = Math.abs(Math.sin(q * 12.9898 + r * 78.233) * 43758.5453) % 1;
    if (Math.abs(x) > 2.4) grottoTiles.push([q, r, h < 0.4 ? '#1f3142' : h < 0.75 ? '#243a4e' : '#1b2b3a', 0.3, 1.2]);
    else grottoTiles.push([q, r, '#0a1824', -0.8, 0.1]);
  }

const BANK = 0.3;
const GROTTO = [
  { ground: true, tiles: grottoTiles },
  { water: { at: [0, 0, -3], size: [5.0, 21.5], colour: '#123f54', opacity: 0.74 } },
  ...[[-3.4, 2.0, 0, 1.2], [-3.8, -3.2, 60, 1.4], [3.5, 0.0, 120, 1.3], [3.8, -5.0, 0, 1.5], [-3.5, -8.5, 180, 1.4], [3.4, -10.5, 60, 1.3], [-3.2, 5.5, 120, 1.1], [3.3, 4.8, 0, 1.1],
    [-5.6, -1, 30, 1.9], [5.7, -3, 90, 2.0], [-5.8, -7, 150, 2.0], [5.6, -9, 210, 1.9], [-5.5, 4, 270, 1.7], [5.6, 3, 330, 1.8], [-5.2, -12, 0, 1.8], [5.0, -12.5, 60, 1.8]]
    .map(([x, z, turn, scale]) => place('cave-rock-mossy', x, BANK, z, turn, { scale })),
  place('glowcap-giant', 2.7, BANK, -2.2, 180),
  place('glowcap-cluster', -2.7, BANK, -0.8, 30), place('glowcap-cluster', 2.8, BANK, 2.6, 90), place('glowcap-cluster', -2.9, BANK, -6.2, 0),
  place('glowcap-violet', 3.0, BANK, -7.4, 0), place('glowcap-violet', -2.5, BANK, 3.4, 60),
  place('ambercap-cluster', -2.8, BANK, -3.9, 0), place('ambercap-cluster', 2.6, BANK, -10.8, 200), place('ambercap-cluster', -2.6, BANK, -10, 40),
  ...[[-1.3, -2.6, 0], [1.1, -5.8, 70], [-0.9, -9.2, 130], [1.4, 1.8, 200], [-1.4, 4.2, 20]].map(([x, z, turn]) => place('lilycap-pads', x, 0, z, turn, { noShadow: true })),
  place('skiff-lantern', 0.25, 0, 0.8, 90, { noShadow: true }),
  place('grove-spirit', 0.25, 0.1, 1.35, 15, { noShadow: true }), place('grove-spirit', 0.25, 0.1, 0.35, -10, { noShadow: true }),
  place('glowfin-newt', -0.7, -0.5, -2.4, 95, { noShadow: true }),
  place('wellkeeper', -1.0, 0, -5.8, -25, { noShadow: true }),
  ...[[-1.2, -1.0], [1.3, -3.6], [-0.4, -7.6], [1.6, 3.4], [0.9, -10.5]].map(([x, z]) => place('glow-motes', x, 0, z, 0, { noShadow: true })),
];

/** A camp on the Rillford road at dusk: people at the fire, the road's hostiles watching from the trees, a beast close by. */
const campTiles = hexDisk(10).map(([q, r]) => {
  const h = Math.abs(Math.sin(q * 39.346 + r * 11.135) * 24634.6345) % 1;
  return [q, r, h < 0.33 ? '#a8c86a' : h < 0.66 ? '#9fc162' : '#b1ce73'];
});
const pose = (clip, t, props = {}) => ({ pose: { clip, t, props } });
const CAMP = [
  { ground: true, tiles: campTiles },
  ...[[0, 1], [1, 1], [-1, 2], [0, 2], [1, 0], [-1, 1], [2, 0], [-2, 2]].map(([q, r]) => piece('paving-gravel', q, r, 0, { noShadow: true })),
  place('campfire', 0, 0, 0),
  place('bench-log', 0, 0, -1.6, 0),
  place('bench-log', -1.75, 0, 0.3, 90),
  place('tent-caravan', -2.2, 0, -4.6, 20),
  place('woodpile', 3.5, 0, 0.1, -20),
  place('lantern-post', 1.6, 0, -2.4),
  place('crate', 0.9, 0, -3.7, 15), place('barrel', 1.6, 0, -4.0), place('grain-sacks', 1.4, 0, 3.0, 40),
  place('oak-vale', -6.2, 0, -2.4, 30), place('oak-vale-young', -4.4, 0, -5.6, 0), place('pine-deepwood', 0.8, 0, -7.4, 0), place('pine-deepwood', 4.6, 0, -7.4, 60),
  place('birch-strand', 7.6, 0, -2.2, 0), place('pine-deepwood-young', -7.4, 0, 1.2, 0), place('boulder-granite', -4.6, 0, 3.4, 0), place('bush-bramble', -6.0, 0, -0.4, 0),
  place('coast-fireside', -0.45, 0, -1.6, 0, pose('Sit', 0.4)),
  place('mara-venn', 0.5, 0, -1.6, -6, pose('Sit', 1.7)),
  place('edda-sorn', -1.75, 0, 0.3, 90, pose('Sit', 2.4)),
  place('wanderer', 1.3, 0, -0.9, -60, pose('Idle', 0.9)),
  place('joss-merrin', 0.2, 0, 1.4, 170, pose('Talk', 0.6)),
  place('pell-dunmore', 4.1, 0, -1.0, -32, pose('Swing', 0.4, { Socket_RightHand: 'axe' })),
  place('toll-jumper', -4.6, 0, -3.0, 55, pose('Idle', 1.4, { Socket_RightHand: 'sword' })),
  place('cut-road-archer', -5.4, 0, -1.6, 75, pose('Idle', 0.3, { Socket_LeftHand: 'bow' })),
  place('shield-deserter', -3.9, 0, 1.1, 25, pose('Idle', 0.8, { Socket_RightHand: 'sword', Socket_LeftHand: 'shield' })),
  place('thornback', 3.9, 0, -4.5, -62, pose('Walk', 0.35)),
];

export const SCENES = [
  { name: 'scene-rillford', pieces: RILLFORD, view: { from: [17, 15.5, 22], to: [-0.5, 0.2, 0.8] } },
  { name: 'scene-grotto', night: true, pieces: GROTTO, view: { from: [0.5, 5.2, 9.0], to: [0, 1.0, -4.5], fov: 44 }, width: 1600, height: 1600 },
  { name: 'scene-camp', pieces: CAMP, view: { from: [7.5, 6.2, 10.5], to: [-0.2, 0.7, -1.3], fov: 34 } },
];
