/**
 * Six-Realms World, Gothic 3 Character/Perks & 42-Quest Chronicle Engine for Tervain 0.0.1190.
 * Connects six original continents, eighteen factions (Gothic 3 0–100% standing),
 * thirty-six regional quests (6 per continent), six cross-continent bridging quests,
 * Gothic 3 Learning Points (LP) & 12 Mastery Perks, D&D d20 + attribute skill checks,
 * in-world 3D Envoys, and Witcher 3–calibrated regional biome atmospheres.
 */

export const SIX_REALMS_SAVE_KEY = 'tervain:0.3:six-realms:1';
export { SIX_REALMS_TOWNS, TOWN_BY_ID, townsForRealm } from './six-realms-towns.js';
import { TOWN_BY_ID, townsForRealm } from './six-realms-towns.js';

export const GOTHIC3_ATTRIBUTES = [
  { id: 'might', name: 'Might & Melee', short: 'Might', base: 2, desc: 'Heavy labour, boarding grapples, and front-line steel.' },
  { id: 'hunting', name: 'Hunting & Seamanship', short: 'Hunting', base: 2, desc: 'Ranged aim, rigging balance, and wilderness tracking.' },
  { id: 'ancientKnowledge', name: 'Ancient Knowledge', short: 'Lore', base: 2, desc: 'Runic domes, Hearth-Flame wards, Amber seals, and Soul-Tide rifts.' },
  { id: 'smithing', name: 'Smithing & Craft', short: 'Smithing', base: 2, desc: 'Ore-tempering, caravel refits, and obsidian harpoon forging.' },
  { id: 'cunning', name: 'Cunning & Thievery', short: 'Cunning', base: 1, desc: 'Curfew smuggling, lock-wards, and corsair reconnaissance.' },
  { id: 'persuasion', name: 'Persuasion & Command', short: 'Command', base: 2, desc: 'Camp truces, harbor charters, and convening the Six-Realm Concord.' },
];

export const SIX_REALMS_PERKS = [
  {
    id: 'ore-breaker',
    realm: 'ward-basin',
    name: 'Ore-Breaker’s Swing',
    costLp: 2,
    minStanding: 25,
    bonuses: { might: 2, smithing: 1 },
    desc: 'Deep-shaft pick technique taught by the Free Shaft Miners (+2 Might, +1 Smithing).',
  },
  {
    id: 'dome-ward',
    realm: 'ward-basin',
    name: 'Dome-Touched Ward',
    costLp: 3,
    minStanding: 40,
    bonuses: { ancientKnowledge: 2 },
    desc: 'Mire-Reed resonance attunement that steadies the mind near storm-wards (+2 Lore).',
  },
  {
    id: 'harbor-blade',
    realm: 'khorin-reach',
    name: 'Harbor Master’s Parry',
    costLp: 2,
    minStanding: 25,
    bonuses: { smithing: 2, might: 1 },
    desc: 'Khorin Paladin & smith drill for turning heavy wyrm-scale blows (+2 Smithing, +1 Might).',
  },
  {
    id: 'hearth-rune',
    realm: 'khorin-reach',
    name: 'Hearth-Flame Seal',
    costLp: 3,
    minStanding: 40,
    bonuses: { ancientKnowledge: 2, persuasion: 1 },
    desc: 'Monastery sea-ward script respected across northern ports (+2 Lore, +1 Command).',
  },
  {
    id: 'wayfarer-stride',
    realm: 'mainland',
    name: 'Wayfarer’s Endurance',
    costLp: 2,
    minStanding: 15,
    bonuses: { hunting: 2, might: 1 },
    desc: 'Bellwether river-ranger conditioning across fens, snow-bridges, and dunes (+2 Hunting, +1 Might).',
  },
  {
    id: 'accord-voice',
    realm: 'mainland',
    name: 'Voice of the Three Crowns',
    costLp: 3,
    minStanding: 40,
    bonuses: { persuasion: 2 },
    standingBonus: 4,
    desc: 'Sworn witness rhetoric that earns +4% extra faction standing whenever a quest resolves.',
  },
  {
    id: 'amber-staff',
    realm: 'caldera-isle',
    name: 'Volcano Bastion Stance',
    costLp: 2,
    minStanding: 25,
    bonuses: { might: 2, ancientKnowledge: 1 },
    desc: 'Balanced iron-shod staff defence from Caldera’s Amber Monastery (+2 Might, +1 Lore).',
  },
  {
    id: 'colossus-binder',
    realm: 'caldera-isle',
    name: 'Obsidian Seal-Reader',
    costLp: 3,
    minStanding: 45,
    bonuses: { ancientKnowledge: 2, smithing: 1 },
    desc: 'Deciphers buried Colossus vault discs and volcanic forge inscriptions (+2 Lore, +1 Smithing).',
  },
  {
    id: 'corsair-cunning',
    realm: 'pale-archipelago',
    name: 'Salt-Cove Privateer',
    costLp: 2,
    minStanding: 25,
    bonuses: { cunning: 2, persuasion: 1 },
    desc: 'Deck-fighting footwork and harbour smuggling craft (+2 Cunning, +1 Command).',
  },
  {
    id: 'powder-broadside',
    realm: 'pale-archipelago',
    name: 'Tidal Harpoon & Powder',
    costLp: 3,
    minStanding: 45,
    bonuses: { hunting: 2, cunning: 1 },
    desc: 'Combines black-powder timing with Reef Tide-Weaver current reading (+2 Hunting, +1 Cunning).',
  },
  {
    id: 'rift-vow',
    realm: 'rift-isles',
    name: 'Rift-Hunter’s Vow',
    costLp: 2,
    minStanding: 25,
    bonuses: { might: 1, ancientKnowledge: 1, persuasion: 1 },
    desc: 'Silver-glass lantern discipline that resists twilight soul-drain (+1 Might, +1 Lore, +1 Command).',
  },
  {
    id: 'soul-navigator',
    realm: 'rift-isles',
    name: 'Soul-Tide Navigator',
    costLp: 3,
    minStanding: 45,
    bonuses: { ancientKnowledge: 2, hunting: 2 },
    desc: 'Sky-Corsair astral sextant mastery across sea-lanes and upper wind-corridors (+2 Lore, +2 Hunting).',
  },
];

export const PERK_BY_ID = new Map(SIX_REALMS_PERKS.map((p) => [p.id, p]));

export const REALMS = [
  {
    id: 'ward-basin',
    act: 'Act I',
    gameTitle: 'Gothic 1',
    name: 'The Ward-Basin',
    subtitle: 'Valley of the Fractured Dome',
    scale: { areaKm2: 1.2, widthM: 1200, depthM: 1000, elevationM: [-80, 260], ueCellSizeM: 128, ueStreamingRangeM: 384, scaleLabel: '1.2 km² · Compact Vertical Ore-Basin' },
    climate: 'Storm-slate ore basin & pine cliffs',
    portName: 'Storm-Cove Landing',
    skyPortName: 'Rim-Mast Crag',
    musicMode: 'ward-basin',
    atlasPos: { u: 0.16, v: 0.24 },
    palette: { land: '#636d5b', ridge: '#485046', coast: '#8a917c', accent: '#79a9d6' },
    polygon: [
      [0.07, 0.17], [0.13, 0.13], [0.22, 0.14], [0.25, 0.21],
      [0.24, 0.30], [0.18, 0.34], [0.10, 0.31], [0.06, 0.24],
    ],
    peaks: [[0.14, 0.19], [0.19, 0.21], [0.13, 0.26]],
    zones: [
      { name: 'Iron Keep Courtyard', u: 0.15, v: 0.22, role: 'Ore-baron fortress & trade lift' },
      { name: 'Mire-Reed Fen Camp', u: 0.21, v: 0.28, role: 'Stilt walkways & resonance chants' },
      { name: 'Free Shaft Smelter', u: 0.11, v: 0.21, role: 'Runaway miners’ ore cauldron' },
      { name: 'The Deep Gallery', u: 0.17, v: 0.29, role: 'Subterranean Sleeper vault' },
    ],
    envoy: {
      name: 'Foreman Darek',
      title: 'Envoy of the Free Shafts',
      slot: 'ferryman',
      cloak: 'SlateWool',
      accent: 'CapNight',
      greeting: 'You smell of clean sea-air, stranger. Up here under the cracked Dome, every lump of magic ore is bought in sweat—and whatever woke beneath our deepest shaft is shaking the whole Northern Sea.',
    },
    landmark: 'dome',
    summary:
      'A sunken iron-and-ore valley once sealed beneath a crackling runic storm-dome. Since the dome split, three camps quarrel over the deep shafts while old tremors wake beneath the stone.',
    atmosphere: {
      blend: 0.85,
      sky: '#506478',
      mist: '#758796',
      fill: '#9ab4cc',
      ground: '#3c433e',
      sun: '#d8dfeb',
      rim: '#79a8d8',
      cloudTint: '#8da0b0',
      cloudDensity: 0.56,
      scatter: 0.18,
      sunShafts: 0.28,
      windStrength: 1.25,
      waterDeep: '#1d3640',
      waterFlow: '#2b4d5a',
      waterBank: '#577375',
      moteKind: 'ash',
      moteColor: '#9fc5e8',
    },
    factions: [
      { id: 'iron-keep', name: 'Iron Keep Wardens', role: 'Ore-barons holding the old keep and trade lift', base: 18 },
      { id: 'mire-reed', name: 'Mire-Reed Brotherhood', role: 'Fen-dwellers listening to the hum under the rock', base: 14 },
      { id: 'free-shafts', name: 'Free Shaft Miners', role: 'Runaway diggers forging a tunnel out through the crags', base: 22 },
    ],
  },
  {
    id: 'khorin-reach',
    act: 'Act II',
    gameTitle: 'Gothic 2',
    name: 'Khorin Reach',
    subtitle: 'Harbor of the Wyrm-Sign',
    scale: { areaKm2: 2.8, widthM: 1850, depthM: 1500, elevationM: [0, 310], ueCellSizeM: 128, ueStreamingRangeM: 512, scaleLabel: '2.8 km² · Harbor Island & Uplands' },
    climate: 'North-Sea mist, timber harbor & highland farms',
    portName: 'Khorin Old Harbor',
    skyPortName: 'Citadel Sky-Tower',
    musicMode: 'khorin-reach',
    atlasPos: { u: 0.43, v: 0.22 },
    palette: { land: '#6e7e57', ridge: '#525f45', coast: '#a49b7d', accent: '#d8b46d' },
    polygon: [
      [0.34, 0.15], [0.43, 0.12], [0.51, 0.15], [0.53, 0.24],
      [0.49, 0.31], [0.40, 0.32], [0.34, 0.26],
    ],
    peaks: [[0.42, 0.17], [0.47, 0.20]],
    zones: [
      { name: 'Khorin Old Harbor', u: 0.38, v: 0.25, role: 'Drydocks, customs quay & lighthouse' },
      { name: 'Hearth-Flame Monastery', u: 0.44, v: 0.17, role: 'Highland library & rune forge' },
      { name: 'Onar’s Upland Farms', u: 0.48, v: 0.24, role: 'Free-mercenary grain estates' },
      { name: 'Wyrm-Sign Pass', u: 0.36, v: 0.19, role: 'Smoke-scarred gate to the Ward-Basin' },
    ],
    envoy: {
      name: 'Harbormaster Halden',
      title: 'Keeper of the Khorin Quay',
      slot: 'reeve',
      cloak: 'ClothBlue',
      accent: 'Gold',
      greeting: 'Keep your papers dry and your steel sharp. Since the Ward-Basin’s dome came down, Ash-Wyrms have been circling the upland pass and every ship in Khorin Harbor is spoken for.',
    },
    landmark: 'harbor',
    summary:
      'A walled timber harbor guarding the northern strait. Ash-Wyrms roused by the fallen Dome circle the upland pass while harbor paladins, free-mercenaries, and hearth-mages vie for the fleet.',
    atmosphere: {
      blend: 0.72,
      sky: '#6a899e',
      mist: '#9eb4be',
      fill: '#cadbe4',
      ground: '#4a5443',
      sun: '#f4dfbe',
      rim: '#a6c6dd',
      cloudTint: '#c8d6dc',
      cloudDensity: 0.48,
      scatter: 0.26,
      sunShafts: 0.36,
      windStrength: 1.35,
      waterDeep: '#204555',
      waterFlow: '#316272',
      waterBank: '#6f908e',
      moteKind: 'sea-mist',
      moteColor: '#d9ecf5',
    },
    factions: [
      { id: 'harbor-paladins', name: 'Harbor Paladins', role: 'Sworn knights rationing steel and ship charters', base: 20 },
      { id: 'highland-mercs', name: 'Highland Free-Mercenaries', role: 'Farmstead swords hired to defy royal levies', base: 16 },
      { id: 'hearth-circle', name: 'Circle of the Hearth-Flame', role: 'Monastery keepers preserving the old sea-ward runes', base: 15 },
    ],
  },
  {
    id: 'mainland',
    act: 'Act III',
    gameTitle: 'Gothic 3',
    name: 'The Mainland · Bellwether Vale',
    subtitle: 'The Three Crowns War',
    scale: { areaKm2: 14.5, widthM: 4200, depthM: 3450, elevationM: [-12, 640], ueCellSizeM: 256, ueStreamingRangeM: 768, scaleLabel: '14.5 km² · Tri-Biome Mainland' },
    climate: 'Golden river vale, frost peaks & ochre deserts',
    portName: 'Westbank Wharf',
    skyPortName: 'Rimeward Sky-Tower',
    musicMode: 'mainland',
    atlasPos: { u: 0.50, v: 0.53 },
    palette: { land: '#748758', ridge: '#586246', coast: '#b4a379', accent: '#e7c47a' },
    polygon: [
      [0.35, 0.43], [0.46, 0.39], [0.60, 0.40], [0.65, 0.49],
      [0.62, 0.62], [0.51, 0.66], [0.39, 0.63], [0.33, 0.54],
    ],
    peaks: [[0.48, 0.43], [0.55, 0.45], [0.43, 0.50], [0.57, 0.55]],
    zones: [
      { name: 'Westbank & Rillford', u: 0.47, v: 0.52, role: 'Bellwether Crossing & ferry bell' },
      { name: 'Alder Basin', u: 0.39, v: 0.49, role: 'Millhaven waterwheels & Bramblekeep' },
      { name: 'Rimeward Heights', u: 0.55, v: 0.44, role: 'Frost-furnace & Orc highland halls' },
      { name: 'Saltward Expanse', u: 0.54, v: 0.60, role: 'Qas-Well cisterns & desert caravans' },
    ],
    envoy: {
      name: 'Chronicler Seraphine',
      title: 'Cartographer of the Six Shores',
      slot: 'reeve',
      cloak: 'Cloak',
      accent: 'Ochre',
      greeting: 'Bellwether Vale sits at the crossroads of the Known Sea. Watch the southern wharf and the northern sky-mast—ships and wind-barges call here on a living clock from every shore.',
    },
    landmark: 'bell',
    summary:
      'Heartland of the Known Sea—where Bellwether Crossing, Alder Basin, snowy Rimeward Heights, and the sun-baked Saltward Expanse stand between Orc war-clans, Free-Rebels, and the Water-Court.',
    atmosphere: {
      blend: 0.0, // Exact Bellwether Vale 0.0.1190 golden baseline!
      sky: '#7ca7b5',
      mist: '#c5d7cf',
      fill: '#ddebe9',
      ground: '#5d664f',
      sun: '#fff1d4',
      rim: '#a9ced6',
      cloudTint: '#f7f5f0',
      cloudDensity: 0.36,
      scatter: 0.24,
      sunShafts: 0.44,
      windStrength: 1.0,
      waterDeep: '#244b52',
      waterFlow: '#36686c',
      waterBank: '#6f9482',
      moteKind: 'pollen',
      moteColor: '#f5e7c4',
    },
    factions: [
      { id: 'westbank-accord', name: 'Westbank & Alder Accord', role: 'River towns and free-rebels defending the crossing', base: 24 },
      { id: 'rimeward-clans', name: 'Rimeward Orc & Frost Clans', role: 'Highland war-forges and northern mountain smiths', base: 14 },
      { id: 'saltward-court', name: 'Saltward Water-Court', role: 'Southern desert caravans and cistern-judges', base: 14 },
    ],
  },
  {
    id: 'caldera-isle',
    act: 'Act IV',
    gameTitle: 'Risen 1',
    name: 'Caldera Isle',
    subtitle: 'Silence of the Gods',
    scale: { areaKm2: 2.2, widthM: 1600, depthM: 1400, elevationM: [0, 480], ueCellSizeM: 128, ueStreamingRangeM: 448, scaleLabel: '2.2 km² · Volcanic Peak Island' },
    climate: 'Volcanic peak, amber monastery & storm cliffs',
    portName: 'Caldera Harbor',
    skyPortName: 'Volcano Peak Mooring',
    musicMode: 'caldera-isle',
    atlasPos: { u: 0.20, v: 0.64 },
    palette: { land: '#7c6551', ridge: '#543c32', coast: '#a48a6b', accent: '#f08d49' },
    polygon: [
      [0.11, 0.56], [0.19, 0.52], [0.28, 0.56], [0.30, 0.66],
      [0.24, 0.75], [0.14, 0.74], [0.09, 0.66],
    ],
    peaks: [[0.20, 0.61], [0.23, 0.65]],
    zones: [
      { name: 'Caldera Curfew Harbor', u: 0.16, v: 0.70, role: 'Whitewashed alleys & storm sea-wall' },
      { name: 'Marsh Freeholder Camp', u: 0.14, v: 0.62, role: 'Banyan swamp & salvaged ruin gold' },
      { name: 'Amber Monastery', u: 0.23, v: 0.58, role: 'Clifftop cloister on the volcano flank' },
      { name: 'The Magma Vault', u: 0.21, v: 0.63, role: 'Basalt chamber of the Fire-Colossus' },
    ],
    envoy: {
      name: 'Prior Casten',
      title: 'Legate of the Amber Monastery',
      slot: 'ferryman',
      cloak: 'ClothRed',
      accent: 'Ember',
      greeting: 'The day your Mainland bells silenced the sky-gods, the sea-bed split beneath Caldera. Ash falls on our cloister tiles while the Fire-Colossus hammers against five ancient amber seals.',
    },
    landmark: 'volcano',
    summary:
      'Thrust out of the sea-floor when the Mainland gods fell silent. Beneath the smoking peak lies an ancient Colossus Vault contested by the Amber Monastery, Marsh Freeholders, and Harbor Guild.',
    atmosphere: {
      blend: 0.88,
      sky: '#583f44',
      mist: '#a87052',
      fill: '#e3aa80',
      ground: '#4a3228',
      sun: '#ff9d57',
      rim: '#f07c48',
      cloudTint: '#c87c5d',
      cloudDensity: 0.54,
      scatter: 0.42,
      sunShafts: 0.52,
      windStrength: 1.18,
      waterDeep: '#2a262c',
      waterFlow: '#4b3838',
      waterBank: '#8a6953',
      moteKind: 'embers',
      moteColor: '#ff9a44',
    },
    factions: [
      { id: 'amber-order', name: 'Monastery of the Amber Order', role: 'Volcano inquisitors guarding the crystal seals', base: 16 },
      { id: 'marsh-freeholders', name: 'Marsh Freeholders', role: 'Swamp outlaws salvaging ancient vault relics', base: 18 },
      { id: 'caldera-guild', name: 'Caldera Harbor Guild', role: 'Shipwrights and merchants running the storm blockade', base: 20 },
    ],
  },
  {
    id: 'pale-archipelago',
    act: 'Act V',
    gameTitle: 'Risen 2: Dark Waters',
    name: 'The Pale Archipelagos',
    subtitle: 'The Dark Waters',
    scale: { areaKm2: 4.6, widthM: 2800, depthM: 2200, elevationM: [0, 190], ueCellSizeM: 256, ueStreamingRangeM: 640, scaleLabel: '4.6 km² · Multi-Island Tropical Sea' },
    climate: 'Sun-bleached coral coves & turquoise sea lanes',
    portName: 'Salt-Cove Anchorage',
    skyPortName: 'Tradewind Beacon',
    musicMode: 'pale-archipelago',
    atlasPos: { u: 0.68, v: 0.80 },
    palette: { land: '#8d9b67', ridge: '#65754a', coast: '#d9c99e', accent: '#4cc3be' },
    polygon: [
      [0.57, 0.74], [0.65, 0.71], [0.74, 0.74], [0.78, 0.82],
      [0.72, 0.89], [0.61, 0.88], [0.55, 0.82],
    ],
    peaks: [[0.66, 0.78], [0.72, 0.81]],
    islets: [[0.54, 0.86, 0.022], [0.79, 0.76, 0.019], [0.76, 0.88, 0.016]],
    zones: [
      { name: 'Salt-Cove Tavern & Careenage', u: 0.63, v: 0.82, role: 'Free-Captain sloops & powder stores' },
      { name: 'Fort Cane Sugar-Garrison', u: 0.73, v: 0.77, role: 'Bastion culverins & colonial ledgers' },
      { name: 'Reef Tide-Weaver Lagoon', u: 0.68, v: 0.85, role: 'Coral spirit-totems & shell sextants' },
      { name: 'Abyssal Maelstrom', u: 0.56, v: 0.86, role: 'Hunting ground of the Sea-Colossus' },
    ],
    envoy: {
      name: 'Captain Maren Red-Sail',
      title: 'Commodore of the Salt-Cove Accord',
      slot: 'reeve',
      cloak: 'Plum',
      accent: 'Verdigris',
      greeting: 'Mind the salt spray! Every merchantman south of Caldera is losing planks to the Leviathan’s reefs. Bring us quenched volcanic iron and steady hands, and my broadsides are yours.',
    },
    landmark: 'archipelago',
    summary:
      'Sun-drenched southern atolls, palm forts, and black-powder coves terrorized by the Abyssal Sea-Colossus. Free Captains, Crown Garrisons, and Reef Tide-Weavers hunt four Tidal Relics across the surf.',
    atmosphere: {
      blend: 0.84,
      sky: '#4b98b8',
      mist: '#a8d5cf',
      fill: '#d9f0ec',
      ground: '#707b55',
      sun: '#fff2bf',
      rim: '#7be0d6',
      cloudTint: '#f7f8f4',
      cloudDensity: 0.30,
      scatter: 0.34,
      sunShafts: 0.48,
      windStrength: 1.42,
      waterDeep: '#155c6e',
      waterFlow: '#258a99',
      waterBank: '#63c5be',
      moteKind: 'sun-glint',
      moteColor: '#fff0b2',
    },
    factions: [
      { id: 'free-captains', name: 'Free Captains of Salt-Cove', role: 'Corsair crews armed with black-powder broadsides', base: 20 },
      { id: 'sugar-garrison', name: 'Crown Sugar-Garrison', role: 'Port forts securing the southern sea charts', base: 14 },
      { id: 'tide-weavers', name: 'Reef Tide-Weavers', role: 'Island spirit-navigators reading currents and omens', base: 18 },
    ],
  },
  {
    id: 'rift-isles',
    act: 'Act VI',
    gameTitle: 'Risen 3: Titan Lords',
    name: 'The Rift Isles',
    subtitle: 'The Soul-Tide Convergence',
    scale: { areaKm2: 5.4, widthM: 3100, depthM: 2400, elevationM: [-20, 410], ueCellSizeM: 256, ueStreamingRangeM: 640, scaleLabel: '5.4 km² · Twilight Sky-Archipelago' },
    climate: 'Twilight fog archipelagos & astral sky-spires',
    portName: 'Fog-Pier Anchorage',
    skyPortName: 'Astral Sky-Spire',
    musicMode: 'rift-isles',
    atlasPos: { u: 0.84, v: 0.36 },
    palette: { land: '#55546c', ridge: '#38364d', coast: '#827e96', accent: '#b78cf2' },
    polygon: [
      [0.75, 0.25], [0.85, 0.22], [0.92, 0.29], [0.93, 0.42],
      [0.86, 0.49], [0.76, 0.45], [0.73, 0.34],
    ],
    peaks: [[0.84, 0.31], [0.88, 0.38], [0.80, 0.39]],
    islets: [[0.73, 0.49, 0.017], [0.93, 0.23, 0.015]],
    zones: [
      { name: 'Fog-Pier Iron Bastion', u: 0.78, v: 0.40, role: 'Rift-Hunter citadel & silver beacons' },
      { name: 'Taranis Crystal Spire', u: 0.86, v: 0.29, role: 'Runesmith pylons & sky-barge dock' },
      { name: 'Veil Corsair Cove', u: 0.82, v: 0.45, role: 'Storm-warded airship & brig anchorage' },
      { name: 'Heart of the Astral Rift', u: 0.89, v: 0.37, role: 'Violet tear where six tides converge' },
    ],
    envoy: {
      name: 'Warden-Captain Ilian',
      title: 'First Lantern of the Rift Bastion',
      slot: 'ferryman',
      cloak: 'Navy',
      accent: 'GlowViolet',
      greeting: 'Every broken ward since the Ward-Basin Dome bleeds into our eastern sky. Keep your lantern close—only when all six shores answer one signal can we bind the Soul-Tide.',
    },
    landmark: 'rift',
    summary:
      'Where the sundered echoes of the Dome, the silenced Gods, and the fallen Colossi tear open violet rifts in the dusk. Only a Six-Realm Concord can bind the Soul-Tide and mend the horizon.',
    atmosphere: {
      blend: 0.90,
      sky: '#2c2b48',
      mist: '#565078',
      fill: '#8f88bd',
      ground: '#2d2b3b',
      sun: '#cbb2f2',
      rim: '#84c6e8',
      cloudTint: '#726a99',
      cloudDensity: 0.62,
      scatter: 0.30,
      sunShafts: 0.34,
      windStrength: 0.86,
      waterDeep: '#1d2038',
      waterFlow: '#30345c',
      waterBank: '#635c8a',
      moteKind: 'rift-motes',
      moteColor: '#c99eff',
    },
    factions: [
      { id: 'rift-hunters', name: 'Rift-Hunters of the Bastion', role: 'Oath-bound wardens hunting twilight shade-lords', base: 18 },
      { id: 'crystal-guardians', name: 'Crystal Guardians', role: 'Runesmiths anchoring the floating sky-spires', base: 16 },
      { id: 'sky-corsairs', name: 'Sky-Corsairs of the Veil', role: 'Airship captains steering through astral storms', base: 18 },
    ],
  },
];

export const REALM_BY_ID = new Map(REALMS.map((r) => [r.id, r]));

export const SIX_REALMS_QUESTS = [
  // === ACT I: WARD-BASIN (6 regional quests) ===
  {
    id: 'wb-three-camps',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Oath of the Three Camps',
    giver: 'Foreman Darek (Free Shafts)',
    summary: 'Earn the trust of the Iron Keep, Mire-Reed Brotherhood, or Free Shaft Miners to gain passage into the deepest ore gallery.',
    choices: [
      { id: 'back-miners', label: 'Arm the Free Shaft diggers', reward: '+18 Free Shaft Miners · +2 LP', standing: { 'free-shafts': 18, 'iron-keep': -4 } },
      { id: 'broker-truce', label: '[Command DC 12] Broker an ore-ration truce across all three camps', check: { skill: 'persuasion', dc: 12 }, reward: '+14 all Ward-Basin factions · +2 LP', standing: { 'iron-keep': 14, 'mire-reed': 14, 'free-shafts': 14 } },
    ],
  },
  {
    id: 'wb-fen-harvest',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Harvest of the Mire-Reed Stills',
    giver: 'Novice Talen (Mire-Reed Fen)',
    summary: 'Clear bog-lurkers from the stilt-walks and decide which camp receives the calming reed-distillate needed by deep-shaft diggers.',
    choices: [
      { id: 'share-miners', label: 'Divide the reed-tonics evenly with the shaft hospitals', reward: '+14 Mire-Reed · +10 Free Shafts · +2 LP', standing: { 'mire-reed': 14, 'free-shafts': 10 } },
      { id: 'sell-keep', label: 'Trade the harvest for Iron Keep steel rations', reward: '+16 Iron Keep · +6 Mire-Reed · +2 LP', standing: { 'iron-keep': 16, 'mire-reed': 6 } },
    ],
  },
  {
    id: 'wb-crawler-plates',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Chitin Plates of the Collapsed Vein',
    giver: 'Armorer Wolf (Free Shafts)',
    summary: 'Prized rock-crawler carapace from the dark side-tunnels can be riveted into light mining cuirasses that turn falling slate.',
    choices: [
      { id: 'forge-cuirass', label: '[Smithing DC 12] Rivet crawler-plate harnesses for the diggers', check: { skill: 'smithing', dc: 12 }, reward: '+16 Free Shafts · +2 LP', standing: { 'free-shafts': 16 } },
      { id: 'ward-plates', label: 'Inscribe storm-runes onto the plates for fen scouts', reward: '+14 Mire-Reed · +2 LP', standing: { 'mire-reed': 14 } },
    ],
  },
  {
    id: 'wb-focus-stones',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Four Stones of the Broken Dome',
    giver: 'Seer Malen (Mire-Reed)',
    summary: 'Recover the four cracked resonance stones that once held the storm-dome aloft before scavengers shatter them.',
    choices: [
      { id: 'attune-mire', label: '[Lore DC 13] Attune the four stones with Mire-Reed harmonics', check: { skill: 'ancientKnowledge', dc: 13 }, reward: '+18 Mire-Reed Brotherhood · +2 LP', standing: { 'mire-reed': 18 } },
      { id: 'deliver-keep', label: 'Seal the stones inside Iron Keep vaults', reward: '+16 Iron Keep Wardens · +2 LP', standing: { 'iron-keep': 16 } },
    ],
  },
  {
    id: 'wb-free-smelter',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Stand-Off at the Ore Heap',
    giver: 'Captain Gorn (Free Shafts)',
    summary: 'When Iron Keep guards seize the lower hoist, rally a relief party to retake the great ore mound without collapsing the timber props.',
    choices: [
      { id: 'retake-hoist', label: '[Might DC 13] Breach the palisade gate shoulder-to-shoulder', check: { skill: 'might', dc: 13 }, reward: '+18 Free Shafts · +2 LP', standing: { 'free-shafts': 18 } },
      { id: 'buy-lift', label: 'Negotiate shared hoist hours for royal ore shipments', reward: '+12 Iron Keep · +10 Free Shafts · +2 LP', standing: { 'iron-keep': 12, 'free-shafts': 10 } },
    ],
  },
  {
    id: 'wb-vault-sleeper',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'The Sleeper Under the Gallery',
    giver: 'Warden Kael (Iron Keep)',
    summary: 'Descend beneath the flooded mine-shaft and shatter the false altar that kept the Ward-Basin sealed from the world.',
    cinematicOnComplete: 'ward-basin-finale',
    choices: [
      { id: 'shatter-altar', label: 'Shatter the resonance altar cleanly', reward: '+16 Free Shafts · +14 Mire-Reed · +2 LP', standing: { 'free-shafts': 16, 'mire-reed': 14 } },
    ],
  },

  // === ACT II: KHORIN REACH (6 regional quests) ===
  {
    id: 'kr-harbor-charter',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Citizen of Khorin Old Harbor',
    giver: 'Harbormaster Halden',
    summary: 'Apprentice with a harbor smith, alchemist, or shipwright to earn an upper-quarter writ and inspect the paladins’ manifest.',
    choices: [
      { id: 'guild-writ', label: 'Earn the shipwright’s charter honestly', reward: '+16 Harbor Paladins · +10 Hearth Circle · +2 LP', standing: { 'harbor-paladins': 16, 'hearth-circle': 10 } },
      { id: 'merc-pact', label: 'Side with the Highland Free-Mercenaries on the farm road', reward: '+20 Highland Free-Mercenaries · +2 LP', standing: { 'highland-mercs': 20, 'harbor-paladins': -4 } },
    ],
  },
  {
    id: 'kr-missing-folk',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Lanterns of the Missing Quay-Hands',
    giver: 'Watcher Vatras (Harbor Square)',
    summary: 'Follow smugglers’ cove signals along the northern sea-caves to free harbor apprentices impressed by raiders.',
    choices: [
      { id: 'slip-cove', label: '[Cunning DC 12] Slip the sea-cave chains before dawn watch', check: { skill: 'cunning', dc: 12 }, reward: '+16 Harbor Paladins · +12 Hearth Circle · +2 LP', standing: { 'harbor-paladins': 16, 'hearth-circle': 12 } },
      { id: 'storm-cove', label: 'March highland mercenaries down to clear the cove', reward: '+16 Highland Mercenaries · +2 LP', standing: { 'highland-mercs': 16 } },
    ],
  },
  {
    id: 'kr-hearth-trial',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Trial of the Hearth-Flame Cloister',
    giver: 'Master Pyrokar (Hearth Monastery)',
    summary: 'Kindle the upland shrine braziers in blizzard wind and craft a sea-ward scroll inside the monastery scriptorium.',
    choices: [
      { id: 'inscribe-ward', label: '[Lore DC 13] Complete the sea-ward scroll without a blot', check: { skill: 'ancientKnowledge', dc: 13 }, reward: '+18 Circle of the Hearth-Flame · +2 LP', standing: { 'hearth-circle': 18 } },
    ],
  },
  {
    id: 'kr-basin-scout',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Tally from the Ash-Choked Pass',
    giver: 'Captain Garond (Pass Keep)',
    summary: 'Carry siege dispatches back from the smoke-ringed pass proving three Ash-Wyrms are roosting on the broken dome crags.',
    choices: [
      { id: 'deliver-tally', label: '[Hunting DC 12] Outrun the ridge drakes through the pine gorge', check: { skill: 'hunting', dc: 12 }, reward: '+16 Harbor Paladins · +10 Highland Mercenaries · +2 LP', standing: { 'harbor-paladins': 16, 'highland-mercs': 10 } },
    ],
  },
  {
    id: 'kr-hearth-eye',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Mend the Hearth-Eye Amulet',
    giver: 'Archivist Soren (Hearth Circle)',
    summary: 'Gather sea-salt silver and mountain amber to reforge the ancient amulet capable of forcing an Ash-Wyrm to parley.',
    choices: [
      { id: 'reforge-eye', label: 'Restore the Hearth-Eye at the monastery circle', reward: '+20 Circle of the Hearth-Flame · +2 LP', standing: { 'hearth-circle': 20 } },
    ],
  },
  {
    id: 'kr-wyrm-pass',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Ashes Above the Strait',
    giver: 'Commander Valen (Harbor Paladins)',
    summary: 'Drive the awakened Ash-Wyrms from the northern sea-island crags so the caravel lanes reopen to the Mainland.',
    cinematicOnComplete: 'khorin-fleet-sails',
    choices: [
      { id: 'slay-wyrms', label: 'Lead the combined harbor & mercenary vanguard', reward: '+16 Harbor Paladins · +16 Highland Mercenaries · +2 LP', standing: { 'harbor-paladins': 16, 'highland-mercs': 16 } },
    ],
  },

  // === ACT III: MAINLAND — BELLWETHER VALE (6 regional quests) ===
  {
    id: 'ml-westbank-crossing',
    realm: 'mainland',
    kind: 'regional',
    title: 'Hold the Bellwether Crossing',
    giver: 'Reeve Elowen (Westbank)',
    summary: 'Repair the spring-flood bridge, steady the market supply, and decide how Westbank and Rillford answer the Mainland war.',
    choices: [
      { id: 'free-accord', label: 'Swear the Westbank & Alder Accord', reward: '+18 Westbank & Alder Accord · +2 LP', standing: { 'westbank-accord': 18 } },
      { id: 'clan-parley', label: '[Command DC 12] Parley safe-passage tribute with Rimeward Clans', check: { skill: 'persuasion', dc: 12 }, reward: '+16 Rimeward Clans · +10 Westbank · +2 LP', standing: { 'rimeward-clans': 16, 'westbank-accord': 10 } },
    ],
  },
  {
    id: 'ml-alder-mills',
    realm: 'mainland',
    kind: 'regional',
    title: 'Grain Barges of Alder Basin',
    giver: 'Miller Joren (Millhaven)',
    summary: 'Reopen the sluice-gates feeding Millhaven’s waterwheels so Westbank’s common oven never starves for flour.',
    choices: [
      { id: 'guard-barges', label: 'Escort the flour skiffs downriver to Westbank', reward: '+16 Westbank & Alder Accord · +2 LP', standing: { 'westbank-accord': 16 } },
    ],
  },
  {
    id: 'ml-ridge-arena',
    realm: 'mainland',
    kind: 'regional',
    title: 'Trial of the Garrison Ring',
    giver: 'Warmaster Ur-Shak (Highland Outpost)',
    summary: 'Follow Orc custom in a non-lethal blunt-steel bout at the ridge ring to win respect for human and clan carters alike.',
    choices: [
      { id: 'win-bout', label: '[Might DC 13] Hold the chalk ring through three rounds', check: { skill: 'might', dc: 13 }, reward: '+18 Rimeward Orc & Frost Clans · +2 LP', standing: { 'rimeward-clans': 18 } },
    ],
  },
  {
    id: 'ml-rimeward-furnace',
    realm: 'mainland',
    kind: 'regional',
    title: 'Kindle the Great Frost-Furnace',
    giver: 'Forge-Thane Borsk (Rimeward Heights)',
    summary: 'Clear the snow-bridge approaches and relight the mountain smelter whose ore equips both Orc smiths and northern clans.',
    choices: [
      { id: 'relight-furnace', label: '[Smithing DC 13] Relight the Great Frost-Furnace', check: { skill: 'smithing', dc: 13 }, reward: '+22 Rimeward Orc & Frost Clans · +2 LP', standing: { 'rimeward-clans': 22 } },
    ],
  },
  {
    id: 'ml-saltward-cisterns',
    realm: 'mainland',
    kind: 'regional',
    title: 'Judgement of Qas-Well',
    giver: 'Water-Judge Nadir (Saltward Expanse)',
    summary: 'Settle the desert water-rights ledger between merchant caravans and oasis nomads before the southern routes dry up.',
    choices: [
      { id: 'share-cisterns', label: 'Inscribe shared rotation rights on the Water-Court stone', reward: '+22 Saltward Water-Court · +8 Westbank · +2 LP', standing: { 'saltward-court': 22, 'westbank-accord': 8 } },
    ],
  },
  {
    id: 'ml-silent-gods',
    realm: 'mainland',
    kind: 'regional',
    title: 'Twilight of the Warring Crowns',
    giver: 'Tower-Sage Xardath (Vespergate)',
    summary: 'Unseal the five ancient royal focal relics and sever the sky-gods’ war mandate so mortals rule their own valleys.',
    cinematicOnComplete: 'mainland-gods-silent',
    choices: [
      { id: 'sever-mandate', label: '[Lore DC 14] Extinguish the three divine war-beacons', check: { skill: 'ancientKnowledge', dc: 14 }, reward: '+14 all Mainland factions · +2 LP', standing: { 'westbank-accord': 14, 'rimeward-clans': 14, 'saltward-court': 14 } },
    ],
  },

  // === ACT IV: CALDERA ISLE (6 regional quests) ===
  {
    id: 'ci-harbor-storm',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Break the Harbor Curfew',
    giver: 'Shipwright Tomas (Caldera Harbor)',
    summary: 'Slip past the Amber Order’s curfew patrols to uncover why supply ships are vanishing inside the volcanic fog.',
    choices: [
      { id: 'aid-guild', label: '[Cunning DC 12] Open secret harbor beacons for the Guild', check: { skill: 'cunning', dc: 12 }, reward: '+18 Caldera Harbor Guild · +2 LP', standing: { 'caldera-guild': 18 } },
      { id: 'aid-marsh', label: 'Carry the manifest up to the Marsh Freeholders', reward: '+18 Marsh Freeholders · +2 LP', standing: { 'marsh-freeholders': 18 } },
    ],
  },
  {
    id: 'ci-marsh-artifacts',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Golden Bowls of the Sunken Temple',
    giver: 'Don Estéban (Marsh Camp)',
    summary: 'Recover three ceremonial amber-gold bowls looted from volcano fissures and decide whether they fund rebellion or harbor grain.',
    choices: [
      { id: 'fund-freeholders', label: 'Deliver the bowls to the Marsh Freeholder treasury', reward: '+18 Marsh Freeholders · +2 LP', standing: { 'marsh-freeholders': 18 } },
      { id: 'fund-granary', label: 'Auction them cleanly through the Harbor Guild granary', reward: '+18 Caldera Harbor Guild · +2 LP', standing: { 'caldera-guild': 18 } },
    ],
  },
  {
    id: 'ci-monastery-staff',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Cloister of the Crystal Flame',
    giver: 'Master Ignatius (Amber Monastery)',
    summary: 'Pass the Amber Monastery’s staff-and-crystal examination to gain lawful entry to the upper caldera archive.',
    choices: [
      { id: 'pass-cloister', label: '[Lore DC 13] Focus the amber prism beam cleanly', check: { skill: 'ancientKnowledge', dc: 13 }, reward: '+18 Monastery of the Amber Order · +2 LP', standing: { 'amber-order': 18 } },
    ],
  },
  {
    id: 'ci-five-discs',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Five Amber Seal-Discs',
    giver: 'Prior Casten (Amber Monastery)',
    summary: 'Assemble the five crystal seal-discs buried in Caldera’s coastal ruins to open the inner volcano gate.',
    choices: [
      { id: 'present-order', label: 'Lay the five discs on the Monastery lectern', reward: '+20 Monastery of the Amber Order · +2 LP', standing: { 'amber-order': 20 } },
    ],
  },
  {
    id: 'ci-titan-plate',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Panoply of the Basalt Warden',
    giver: 'Runesmith Eldric (Caldera Crag)',
    summary: 'Reassemble the three heat-warded basalt armor plates from sunken priest-crypts so a mortal can walk beside magma.',
    choices: [
      { id: 'temper-basalt', label: '[Smithing DC 13] Quench and bind the basalt panoply', check: { skill: 'smithing', dc: 13 }, reward: '+14 Amber Order · +12 Marsh Freeholders · +2 LP', standing: { 'amber-order': 14, 'marsh-freeholders': 12 } },
    ],
  },
  {
    id: 'ci-fire-colossus',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'The Vault Beneath the Caldera',
    giver: 'Prior Casten & Marsh Elder Ren',
    summary: 'Descend into the smoking lava chamber and bind the Fire-Colossus before the volcano buries the harbor.',
    cinematicOnComplete: 'caldera-colossus-bound',
    choices: [
      { id: 'bind-colossus', label: 'Seal the Fire-Colossus in obsidian rings', reward: '+16 Amber Order · +14 Marsh Freeholders · +10 Guild · +2 LP', standing: { 'amber-order': 16, 'marsh-freeholders': 14, 'caldera-guild': 10 } },
    ],
  },

  // === ACT V: PALE ARCHIPELAGOS (6 regional quests) ===
  {
    id: 'pa-salt-cove-crews',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Parley of the Salt-Cove Captains',
    giver: 'Captain Maren Red-Sail',
    summary: 'Unite three feuding corsair crews and recover their stolen powder kegs from the Crown Sugar-Garrison.',
    choices: [
      { id: 'unite-captains', label: 'Raise the Free Captains’ accord banner', reward: '+20 Free Captains of Salt-Cove · +2 LP', standing: { 'free-captains': 20 } },
      { id: 'charter-crown', label: '[Command DC 12] Negotiate legal privateer letters with the Garrison', check: { skill: 'persuasion', dc: 12 }, reward: '+16 Crown Sugar-Garrison · +10 Free Captains · +2 LP', standing: { 'sugar-garrison': 16, 'free-captains': 10 } },
    ],
  },
  {
    id: 'pa-sugar-culverins',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Culverins of Fort Cane',
    giver: 'Commandant Sebastiano (Fort Cane)',
    summary: 'Re-sight or spike the cliffside bronze culverins overlooking the Salt-Cove narrows before sea-raiders strike at dusk.',
    choices: [
      { id: 'defend-narrows', label: '[Hunting DC 12] Range the culverins against deep-sea kraken spawn', check: { skill: 'hunting', dc: 12 }, reward: '+18 Crown Sugar-Garrison · +8 Free Captains · +2 LP', standing: { 'sugar-garrison': 18, 'free-captains': 8 } },
      { id: 'smuggle-shot', label: '[Cunning DC 13] Divert powder casks to the Salt-Cove sloops', check: { skill: 'cunning', dc: 13 }, reward: '+18 Free Captains · +2 LP', standing: { 'free-captains': 18 } },
    ],
  },
  {
    id: 'pa-reef-totems',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Chants of the Coral Ancestors',
    giver: 'Chani of the Reef Village',
    summary: 'Cleanse corrupted black-oil tide pools around the ancestral coral totems and mediate peace with the plantation quay.',
    choices: [
      { id: 'cleanse-totems', label: '[Lore DC 12] Sing the four-tide purification cadence', check: { skill: 'ancientKnowledge', dc: 12 }, reward: '+18 Reef Tide-Weavers · +2 LP', standing: { 'tide-weavers': 18 } },
    ],
  },
  {
    id: 'pa-tidal-relics',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Four Relics of the Dark Waters',
    giver: 'Tide-Weaver Omana',
    summary: 'Trace drowned reef shrines to gather the four Tidal Relics needed to calm the abyssal maelstrom.',
    choices: [
      { id: 'weave-relics', label: 'Weave the four relics into a bone-and-brass harpoon', reward: '+22 Reef Tide-Weavers · +2 LP', standing: { 'tide-weavers': 22 } },
    ],
  },
  {
    id: 'pa-ghost-galleon',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Helm of the Drowned Flagship',
    giver: 'Quartermaster Patty (Salt-Cove)',
    summary: 'Board a fog-bound wreck caught on Dead-Man’s Atoll to salvage its brass astrolabe and lost sea-charts.',
    choices: [
      { id: 'salvage-astrolabe', label: '[Hunting DC 13] Navigate the reef breakers and haul the astrolabe free', check: { skill: 'hunting', dc: 13 }, reward: '+14 Free Captains · +12 Sugar-Garrison · +2 LP', standing: { 'free-captains': 14, 'sugar-garrison': 12 } },
    ],
  },
  {
    id: 'pa-sea-colossus',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Broadside for the Sea-Colossus',
    giver: 'Captain Maren & Tide-Weaver Omana',
    summary: 'Sail into the storm-wall outside Salt-Cove and break the Leviathan’s hold on the southern trade winds.',
    cinematicOnComplete: 'archipelago-leviathan-fall',
    choices: [
      { id: 'break-leviathan', label: 'Strike the Leviathan with the Tidal Harpoon', reward: '+18 Free Captains · +16 Tide-Weavers · +2 LP', standing: { 'free-captains': 18, 'tide-weavers': 16 } },
    ],
  },

  // === ACT VI: RIFT ISLES (6 regional quests) ===
  {
    id: 'ri-bastion-oath',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Lanterns Along the Fog-Pier',
    giver: 'Warden-Captain Ilian (Rift-Hunters)',
    summary: 'Relight the three silver-glass fog beacons so incoming ships and sky-barges are not dragged into the twilight shoals.',
    choices: [
      { id: 'light-beacons', label: 'Kindle all three silver-glass beacons', reward: '+18 Rift-Hunters · +14 Sky-Corsairs · +2 LP', standing: { 'rift-hunters': 18, 'sky-corsairs': 14 } },
    ],
  },
  {
    id: 'ri-crystal-anchors',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Anchor the Astral Sky-Spires',
    giver: 'Runesmith Vael (Crystal Guardians)',
    summary: 'Stabilize the drifting crystal pylons keeping the Sky-Barge moorings tethered above the Rift Isles.',
    choices: [
      { id: 'tune-pylons', label: '[Lore DC 13] Harmonic-lock the sky-spire anchors', check: { skill: 'ancientKnowledge', dc: 13 }, reward: '+22 Crystal Guardians · +10 Sky-Corsairs · +2 LP', standing: { 'crystal-guardians': 22, 'sky-corsairs': 10 } },
    ],
  },
  {
    id: 'ri-veil-armada',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Convoy of the Veil Corsairs',
    giver: 'Sky-Admiral Alvarez (Veil Cove)',
    summary: 'Break the shadow-reef blockade trapping three supply dirigibles and escort them safely to Fog-Pier.',
    choices: [
      { id: 'escort-dirigibles', label: '[Hunting DC 13] Ride the crosswind shear past the shadow-shoals', check: { skill: 'hunting', dc: 13 }, reward: '+20 Sky-Corsairs of the Veil · +2 LP', standing: { 'sky-corsairs': 20 } },
    ],
  },
  {
    id: 'ri-twilight-portals',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Collapse the Three Twilight Clefts',
    giver: 'Eldric of the Citadel (Rift Bastion)',
    summary: 'Drive iron-crystal ward spikes into the three outer portals pouring hollow shades onto the cliff roads.',
    choices: [
      { id: 'drive-wards', label: '[Might DC 14] Hammer the ward-spikes home under shade fire', check: { skill: 'might', dc: 14 }, reward: '+18 Rift-Hunters · +12 Crystal Guardians · +2 LP', standing: { 'rift-hunters': 18, 'crystal-guardians': 12 } },
    ],
  },
  {
    id: 'ri-soul-vessels',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Vigil of the Restored Soul-Tide',
    giver: 'Runesmith Vael & Tide-Envoy Chani',
    summary: 'Unite crystal geometry, Hearth-Flame runes, and Tide-Weaver chants so hollowed mariners regain their names and memory.',
    choices: [
      { id: 'restore-souls', label: '[Command DC 14] Hold the three orders together through the vigil', check: { skill: 'persuasion', dc: 14 }, reward: '+14 all Rift Isles factions · +2 LP', standing: { 'rift-hunters': 14, 'crystal-guardians': 14, 'sky-corsairs': 14 } },
    ],
  },
  {
    id: 'ri-soul-tide-lord',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Reclaim the Sundered Echo',
    giver: 'Warden-Captain Ilian & Runesmith Vael',
    summary: 'Confront the twilight Shade-Lord in the heart of the Rift and restore the stolen resonance of all six shores.',
    choices: [
      { id: 'seal-shade', label: 'Bind the Shade-Lord beneath the crystal ring', reward: '+20 Rift-Hunters · +16 Crystal Guardians · +2 LP', standing: { 'rift-hunters': 20, 'crystal-guardians': 16 } },
    ],
  },

  // === SIX CROSS-CONTINENT BRIDGING QUESTS ===
  {
    id: 'bridge-dome-shard',
    realm: 'ward-basin',
    toRealm: 'khorin-reach',
    kind: 'bridging',
    chapter: 'Bridge I · Ward-Basin → Khorin Reach',
    title: 'The Dome Shard Ledger',
    giver: 'Foreman Darek → Archivist Soren',
    summary: 'Carry a resonant shard of the shattered Ward-Basin dome aboard HMS Bellwether to Khorin’s Hearth-Flame smiths to forge Wyrm-warded steel.',
    vesselHint: 'HMS Bellwether (Sea-Galleon) or Gilded Zephyr (Sky-Barge)',
    cinematicOnComplete: 'bridge-voyage-seal',
    choices: [
      { id: 'deliver-shard', label: 'Deliver the Dome Shard at Khorin Reach', reward: '+14 Free Shafts · +14 Hearth Circle · +3 LP', standing: { 'free-shafts': 14, 'hearth-circle': 14 } },
    ],
  },
  {
    id: 'bridge-bellwether-keel',
    realm: 'khorin-reach',
    toRealm: 'mainland',
    kind: 'bridging',
    chapter: 'Bridge II · Khorin Reach → The Mainland',
    title: 'Refit the Caravel Bellwether',
    giver: 'Harbormaster Halden → Reeve Elowen',
    summary: 'Secure harbor timber, recruit a sober navigator, and sail HMS Bellwether south from Khorin Reach to relieve Westbank Crossing.',
    vesselHint: 'HMS Bellwether (Sea-Galleon)',
    cinematicOnComplete: 'bridge-bellwether-landfall',
    choices: [
      { id: 'sail-bellwether', label: 'Log the Bellwether manifest at Westbank Wharf', reward: '+15 Harbor Paladins · +15 Westbank Accord · +3 LP', standing: { 'harbor-paladins': 15, 'westbank-accord': 15 } },
    ],
  },
  {
    id: 'bridge-silent-echo',
    realm: 'mainland',
    toRealm: 'caldera-isle',
    kind: 'bridging',
    chapter: 'Bridge III · The Mainland → Caldera Isle',
    title: 'The Silent Bell Echo',
    giver: 'Reeve Elowen → Prior Casten',
    summary: 'Carry a brass tuning-fork cast from Rillford’s silent bell across the storm strait to Caldera’s Amber Monastery to prove why the ocean-floor Colossi woke.',
    vesselHint: 'Saltwind Caravel (Sea-Galleon) or Cloudspire (Sky-Barge)',
    choices: [
      { id: 'present-bell-echo', label: 'Strike the Mainland bell-tone in Caldera’s sanctuary', reward: '+14 Westbank Accord · +16 Amber Order · +3 LP', standing: { 'westbank-accord': 14, 'amber-order': 16 } },
    ],
  },
  {
    id: 'bridge-volcanic-lance',
    realm: 'caldera-isle',
    toRealm: 'pale-archipelago',
    kind: 'bridging',
    chapter: 'Bridge IV · Caldera Isle → Pale Archipelagos',
    title: 'Obsidian for the Salt-Tide',
    giver: 'Shipwright Tomas → Captain Maren',
    summary: 'Ship quenched Caldera volcanic basalt aboard the Saltwind Caravel to Salt-Cove so the Free Captains can tip their Leviathan harpoon.',
    vesselHint: 'Saltwind Caravel (Sea-Galleon)',
    choices: [
      { id: 'deliver-obsidian', label: 'Deliver quenched Caldera basalt to Salt-Cove', reward: '+14 Caldera Guild · +16 Free Captains · +3 LP', standing: { 'caldera-guild': 14, 'free-captains': 16 } },
    ],
  },
  {
    id: 'bridge-astral-compass',
    realm: 'pale-archipelago',
    toRealm: 'rift-isles',
    kind: 'bridging',
    chapter: 'Bridge V · Pale Archipelagos → The Rift Isles',
    title: 'Charting the Soul-Tide',
    giver: 'Tide-Weaver Omana → Sky-Corsairs',
    summary: 'Pair the Reef Tide-Weavers’ shell sextant with high-altitude sky-barge wind logs to plot a safe passage through the Rift Isles’ fog wall.',
    vesselHint: 'Black-Tide Brigantine (Sea-Galleon) or Cloudspire (Sky-Barge)',
    cinematicOnComplete: 'bridge-astral-sextant',
    choices: [
      { id: 'chart-rift-lane', label: 'Pin the Soul-Tide bearing onto the Rift Spire chart', reward: '+16 Tide-Weavers · +16 Sky-Corsairs · +3 LP', standing: { 'tide-weavers': 16, 'sky-corsairs': 16 } },
    ],
  },
  {
    id: 'bridge-six-realms-concord',
    realm: 'rift-isles',
    toRealm: 'mainland',
    kind: 'bridging',
    chapter: 'Grand Finale · All Six Continents',
    title: 'The Six-Realm Concord',
    giver: 'Envoys of the Six Realms',
    summary: 'Call every Sea-Galleon and Sky-Barge line under one lantern signal, uniting Ward-Basin, Khorin, Mainland, Caldera, Pale Archipelagos, and Rift Isles to mend the Shattered Crown.',
    vesselHint: 'Requires visiting at least 3 continents or completing 2 bridging quests',
    cinematicOnComplete: 'six-realms-finale',
    choices: [
      { id: 'seal-concord', label: 'Sound the Six-Realm Concord across sea and sky', reward: '+12 standing across all six continents · +4 LP · Grand Finale Cinematic', standing: { 'free-shafts': 12, 'harbor-paladins': 12, 'westbank-accord': 12, 'amber-order': 12, 'free-captains': 12, 'rift-hunters': 12 } },
    ],
  },
];

export const QUEST_BY_ID = new Map(SIX_REALMS_QUESTS.map((q) => [q.id, q]));

function clampPct(n) {
  return Math.max(0, Math.min(100, Math.round(n)));
}

export function realmStandingTier(score) {
  if (score >= 75) return 'Sworn Champion';
  if (score >= 50) return 'Trusted Envoy';
  if (score >= 25) return 'Known Wayfarer';
  return 'Stranger on the Shore';
}

function hashRollSeed(str, salt = 0) {
  let h = (2166136261 ^ salt) >>> 0;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619) >>> 0;
  }
  return (h % 20) + 1;
}

function defaultState() {
  const standing = {};
  for (const realm of REALMS) {
    for (const faction of realm.factions) {
      standing[faction.id] = faction.base;
    }
  }
  const quests = {};
  for (const q of SIX_REALMS_QUESTS) {
    quests[q.id] = q.id === 'ml-westbank-crossing' || q.id === 'bridge-silent-echo' ? 'active' : 'available';
  }
  return {
    version: 2,
    currentRealm: 'mainland',
    currentTown: 'westbank-rillford',
    visitedRealms: ['mainland'],
    standing,
    quests,
    choices: {},
    rolls: {},
    perks: [],
    trainedAttributes: {},
    learningPoints: 3,
    xp: 0,
    voyages: 0,
    seenCinematics: [],
    trackedQuestId: 'bridge-silent-echo',
  };
}

export class SixRealmsChronicle {
  constructor({ storage } = {}) {
    this.storage = storage ?? (typeof localStorage !== 'undefined' ? localStorage : null);
    this.state = defaultState();
    this.listeners = new Set();
    this.load();
  }

  onChange(fn) {
    this.listeners.add(fn);
    return () => this.listeners.delete(fn);
  }

  emit(event = { type: 'update' }) {
    for (const fn of this.listeners) fn(this.snapshot(), event);
  }

  load() {
    if (!this.storage) return;
    try {
      const raw = this.storage.getItem(SIX_REALMS_SAVE_KEY);
      if (!raw) return;
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return;
      const base = defaultState();
      if (REALM_BY_ID.has(parsed.currentRealm)) base.currentRealm = parsed.currentRealm;
      if (TOWN_BY_ID.has(parsed.currentTown)) base.currentTown = parsed.currentTown;
      else base.currentTown = townsForRealm(base.currentRealm)[0]?.id ?? 'westbank-rillford';
      if (Array.isArray(parsed.visitedRealms)) {
        const valid = parsed.visitedRealms.filter((id) => REALM_BY_ID.has(id));
        if (valid.length) base.visitedRealms = [...new Set(valid)];
      }
      if (parsed.standing && typeof parsed.standing === 'object') {
        for (const key of Object.keys(base.standing)) {
          if (Number.isFinite(parsed.standing[key])) base.standing[key] = clampPct(parsed.standing[key]);
        }
      }
      if (parsed.quests && typeof parsed.quests === 'object') {
        for (const key of Object.keys(base.quests)) {
          if (['available', 'active', 'completed'].includes(parsed.quests[key])) {
            base.quests[key] = parsed.quests[key];
          }
        }
      }
      if (parsed.choices && typeof parsed.choices === 'object') base.choices = { ...parsed.choices };
      if (parsed.rolls && typeof parsed.rolls === 'object') base.rolls = { ...parsed.rolls };
      if (Array.isArray(parsed.perks)) {
        base.perks = [...new Set(parsed.perks.filter((id) => PERK_BY_ID.has(id)))];
      }
      if (parsed.trainedAttributes && typeof parsed.trainedAttributes === 'object') {
        for (const attr of GOTHIC3_ATTRIBUTES) {
          const val = parsed.trainedAttributes[attr.id];
          if (Number.isFinite(val) && val > 0) {
            base.trainedAttributes[attr.id] = Math.min(6, Math.floor(val));
          }
        }
      }
      if (Number.isFinite(parsed.learningPoints)) base.learningPoints = Math.max(0, Math.floor(parsed.learningPoints));
      if (Number.isFinite(parsed.xp)) base.xp = Math.max(0, Math.floor(parsed.xp));
      if (Number.isFinite(parsed.voyages)) base.voyages = Math.max(0, Math.floor(parsed.voyages));
      if (Array.isArray(parsed.seenCinematics)) {
        base.seenCinematics = [...new Set(parsed.seenCinematics.filter((s) => typeof s === 'string'))];
      }
      if (QUEST_BY_ID.has(parsed.trackedQuestId)) base.trackedQuestId = parsed.trackedQuestId;
      this.state = base;
    } catch {
      this.state = defaultState();
    }
  }

  save() {
    if (!this.storage) return;
    try {
      this.storage.setItem(SIX_REALMS_SAVE_KEY, JSON.stringify(this.state));
    } catch {}
  }

  reset() {
    this.state = defaultState();
    this.save();
    this.emit({ type: 'reset' });
  }

  get currentRealm() {
    return REALM_BY_ID.get(this.state.currentRealm) ?? REALMS[2];
  }

  get currentTown() {
    return TOWN_BY_ID.get(this.state.currentTown) ?? townsForRealm(this.state.currentRealm)[0] ?? null;
  }

  attributes() {
    const totals = {};
    for (const attr of GOTHIC3_ATTRIBUTES) {
      totals[attr.id] = attr.base + (this.state.trainedAttributes?.[attr.id] ?? 0);
    }
    // Completed quests & visited realms raise natural seasoning slightly alongside learned LP Perks
    const completedCount = SIX_REALMS_QUESTS.filter((q) => this.state.quests[q.id] === 'completed').length;
    totals.persuasion += Math.floor(this.state.visitedRealms.length / 3);
    totals.hunting += Math.floor(this.state.voyages / 3);
    totals.ancientKnowledge += Math.floor(completedCount / 8);
    for (const perkId of this.state.perks) {
      const perk = PERK_BY_ID.get(perkId);
      if (!perk) continue;
      for (const [k, v] of Object.entries(perk.bonuses ?? {})) {
        if (Object.hasOwn(totals, k)) totals[k] += v;
      }
    }
    return totals;
  }

  canLearnPerk(perkId) {
    const perk = PERK_BY_ID.get(perkId);
    if (!perk) return { ok: false, reason: 'Unknown mastery.' };
    if (this.state.perks.includes(perkId)) return { ok: false, reason: 'Already learned.' };
    if (this.state.learningPoints < perk.costLp) {
      return { ok: false, reason: `Needs ${perk.costLp} LP (${this.state.learningPoints} available).` };
    }
    const st = this.continentStanding(perk.realm).score;
    if (st < perk.minStanding) {
      const rName = REALM_BY_ID.get(perk.realm)?.name.replace('The Mainland · ', '') ?? perk.realm;
      return { ok: false, reason: `Requires ${perk.minStanding}% standing in ${rName} (now ${st}%).` };
    }
    return { ok: true, reason: '' };
  }

  learnPerk(perkId) {
    const check = this.canLearnPerk(perkId);
    if (!check.ok) return check;
    const perk = PERK_BY_ID.get(perkId);
    this.state.learningPoints -= perk.costLp;
    this.state.perks.push(perkId);
    this.save();
    this.emit({ type: 'perk-learned', perkId });
    return { ok: true, perk, remainingLp: this.state.learningPoints };
  }

  canTrainAttribute(attrId) {
    const attr = GOTHIC3_ATTRIBUTES.find((a) => a.id === attrId);
    if (!attr) return { ok: false, reason: 'Unknown attribute.' };
    const trained = this.state.trainedAttributes?.[attrId] ?? 0;
    if (trained >= 6) return { ok: false, reason: 'Mastered (+6 trained).' };
    if (this.state.learningPoints < 1) return { ok: false, reason: 'Needs 1 LP.' };
    return { ok: true, reason: '' };
  }

  trainAttribute(attrId) {
    const check = this.canTrainAttribute(attrId);
    if (!check.ok) return check;
    const attr = GOTHIC3_ATTRIBUTES.find((a) => a.id === attrId);
    this.state.learningPoints -= 1;
    this.state.trainedAttributes[attrId] = (this.state.trainedAttributes?.[attrId] ?? 0) + 1;
    this.save();
    this.emit({ type: 'attribute-trained', attrId });
    return {
      ok: true,
      attr,
      trained: this.state.trainedAttributes[attrId],
      nextValue: this.attributes()[attrId],
      remainingLp: this.state.learningPoints,
    };
  }

  syncMainlandStanding(valeStanding) {
    if (!valeStanding?.entries) return;
    let changed = false;
    const map = [
      ['westbank', 'westbank-accord'],
      ['rimeward', 'rimeward-clans'],
      ['saltward', 'saltward-court'],
    ];
    for (const [valeId, factionId] of map) {
      const entry = valeStanding.entries.find((e) => e.id === valeId);
      if (entry && entry.unlocked) {
        const next = Math.max(this.state.standing[factionId] ?? 0, clampPct(entry.score));
        if (next !== this.state.standing[factionId]) {
          this.state.standing[factionId] = next;
          changed = true;
        }
      }
    }
    if (changed) {
      this.save();
      this.emit({ type: 'standing-sync' });
    }
  }

  continentStanding(realmId) {
    const realm = REALM_BY_ID.get(realmId);
    if (!realm) return { score: 0, tier: realmStandingTier(0), factions: [], kindled: false };
    const factions = realm.factions.map((f) => {
      const score = clampPct(this.state.standing[f.id] ?? f.base);
      return { ...f, score, tier: realmStandingTier(score) };
    });
    const score = clampPct(factions.reduce((sum, f) => sum + f.score, 0) / factions.length);
    const anyDone = SIX_REALMS_QUESTS.some(
      (q) => q.realm === realmId && this.state.quests[q.id] === 'completed',
    );
    return { score, tier: realmStandingTier(score), factions, kindled: score >= 35 || anyDone };
  }

  canCompleteQuest(questId) {
    const quest = QUEST_BY_ID.get(questId);
    if (!quest) return { ok: false, reason: 'Unknown quest.' };
    if (this.state.quests[questId] === 'completed') return { ok: false, reason: 'Already completed.' };
    if (questId === 'bridge-six-realms-concord') {
      const bridgingDone = SIX_REALMS_QUESTS.filter(
        (q) => q.kind === 'bridging' && q.id !== questId && this.state.quests[q.id] === 'completed',
      ).length;
      if (this.state.visitedRealms.length < 3 && bridgingDone < 2) {
        return {
          ok: false,
          reason: `Sail or fly to at least 3 continents (${this.state.visitedRealms.length}/3) or finish 2 bridging quests (${bridgingDone}/2) first.`,
        };
      }
    }
    const requiredRealm = quest.toRealm ?? quest.realm;
    if (this.state.currentRealm !== requiredRealm && this.state.currentRealm !== quest.realm) {
      const target = REALM_BY_ID.get(requiredRealm);
      return {
        ok: false,
        reason: `Board a ship or sky-barge to ${target?.name ?? requiredRealm} to resolve this chapter.`,
      };
    }
    return { ok: true, reason: '' };
  }

  acceptQuest(questId) {
    const quest = QUEST_BY_ID.get(questId);
    if (!quest || this.state.quests[questId] === 'completed') return false;
    this.state.quests[questId] = 'active';
    this.state.trackedQuestId = questId;
    this.save();
    this.emit({ type: 'quest-accepted', questId });
    return true;
  }

  trackQuest(questId) {
    if (!QUEST_BY_ID.has(questId)) return false;
    this.state.trackedQuestId = questId;
    this.save();
    this.emit({ type: 'quest-tracked', questId });
    return true;
  }

  resolveQuest(questId, choiceId, { fixedD20 } = {}) {
    const check = this.canCompleteQuest(questId);
    if (!check.ok) return { ok: false, reason: check.reason };
    const quest = QUEST_BY_ID.get(questId);
    const choice = quest.choices.find((c) => c.id === choiceId) ?? quest.choices[0];
    if (!choice) return { ok: false, reason: 'No valid resolution choice.' };

    // Resolve D&D d20 + Gothic 3 Attribute skill check if present
    let roll = null;
    let standingScale = 1;
    if (choice.check) {
      const attrs = this.attributes();
      const mod = attrs[choice.check.skill] ?? 2;
      const d20 = Number.isFinite(fixedD20)
        ? Math.max(1, Math.min(20, Math.floor(fixedD20)))
        : hashRollSeed(`${questId}:${choice.id}:${this.state.xp}:${this.state.voyages}`, this.state.learningPoints);
      const total = d20 + mod;
      const success = d20 === 20 || (d20 !== 1 && total >= choice.check.dc);
      const attrMeta = GOTHIC3_ATTRIBUTES.find((a) => a.id === choice.check.skill);
      roll = {
        skill: choice.check.skill,
        skillLabel: attrMeta?.short ?? choice.check.skill,
        dc: choice.check.dc,
        d20,
        mod,
        total,
        success,
        summary: `d20 (${d20}) + ${attrMeta?.short ?? choice.check.skill} (+${mod}) = ${total} vs DC ${choice.check.dc} · ${success ? 'Success' : 'Hard-won scrape'}`,
      };
      this.state.rolls[questId] = roll;
      standingScale = success ? 1.15 : 0.65;
    }

    const extraStanding = this.state.perks.includes('accord-voice') ? 4 : 0;
    this.state.quests[questId] = 'completed';
    this.state.choices[questId] = choice.id;
    const lpGain = questId === 'bridge-six-realms-concord' ? 4 : quest.kind === 'bridging' ? 3 : 2;
    this.state.learningPoints += lpGain;
    this.state.xp += quest.kind === 'bridging' ? 150 : 100;

    const standingDeltas = [];
    for (const [factionId, delta] of Object.entries(choice.standing ?? {})) {
      if (Object.hasOwn(this.state.standing, factionId)) {
        const before = this.state.standing[factionId];
        const scaled = delta > 0 ? Math.round(delta * standingScale) + extraStanding : delta;
        const after = clampPct(before + scaled);
        this.state.standing[factionId] = after;
        standingDeltas.push({ factionId, delta: after - before, score: after });
      }
    }

    if (this.state.trackedQuestId === questId) {
      const next = SIX_REALMS_QUESTS.find(
        (q) => q.kind === 'bridging' && this.state.quests[q.id] !== 'completed',
      ) ?? SIX_REALMS_QUESTS.find((q) => this.state.quests[q.id] !== 'completed');
      this.state.trackedQuestId = next?.id ?? questId;
    }
    this.save();
    this.emit({ type: 'quest-completed', questId, choiceId: choice.id, standingDeltas, roll, lpGain });
    return {
      ok: true,
      quest,
      choice,
      roll,
      lpGain,
      standingDeltas,
      cinematic: quest.cinematicOnComplete ?? null,
    };
  }

  arriveAtRealm(realmId, vesselId = null) {
    const realm = REALM_BY_ID.get(realmId);
    if (!realm) return null;
    const firstVisit = !this.state.visitedRealms.includes(realmId);
    const changed = this.state.currentRealm !== realmId;
    this.state.currentRealm = realmId;
    this.state.currentTown = townsForRealm(realmId)[0]?.id ?? this.state.currentTown;
    if (firstVisit) {
      this.state.visitedRealms.push(realmId);
      this.state.xp += 75;
      this.state.learningPoints += 1;
    }
    if (changed || vesselId) this.state.voyages += 1;
    const localStarter = SIX_REALMS_QUESTS.find(
      (q) => q.realm === realmId && q.kind === 'regional' && this.state.quests[q.id] === 'available',
    );
    if (localStarter) this.state.quests[localStarter.id] = 'active';
    this.save();
    this.emit({ type: 'realm-arrival', realmId, vesselId, firstVisit });
    return { realm, firstVisit, voyages: this.state.voyages };
  }

  teleportToTown(townId) {
    const town = TOWN_BY_ID.get(townId);
    if (!town) return { ok: false, reason: 'Unknown town.' };
    const realm = REALM_BY_ID.get(town.realmId);
    if (!realm) return { ok: false, reason: 'Unknown continent.' };
    const firstVisit = !this.state.visitedRealms.includes(realm.id);
    this.state.currentRealm = realm.id;
    this.state.currentTown = town.id;
    if (firstVisit) {
      this.state.visitedRealms.push(realm.id);
    }
    const localStarter = SIX_REALMS_QUESTS.find(
      (q) => q.realm === realm.id && q.kind === 'regional' && this.state.quests[q.id] === 'available',
    );
    if (localStarter) this.state.quests[localStarter.id] = 'active';
    this.save();
    this.emit({ type: 'town-teleport', townId: town.id, realmId: realm.id, firstVisit });
    return { ok: true, town, realm, firstVisit };
  }

  markCinematicSeen(cinematicId) {
    if (!cinematicId || this.state.seenCinematics.includes(cinematicId)) return;
    this.state.seenCinematics.push(cinematicId);
    this.save();
  }

  snapshot() {
    const completedQuests = SIX_REALMS_QUESTS.filter((q) => this.state.quests[q.id] === 'completed').length;
    const completedBridging = SIX_REALMS_QUESTS.filter(
      (q) => q.kind === 'bridging' && this.state.quests[q.id] === 'completed',
    ).length;
    const continentStandings = Object.fromEntries(
      REALMS.map((r) => [r.id, this.continentStanding(r.id)]),
    );
    const kindledCount = Object.values(continentStandings).filter((c) => c.kindled).length;
    const level = 1 + Math.floor(this.state.xp / 250);
    return {
      currentRealmId: this.state.currentRealm,
      currentRealm: this.currentRealm,
      currentTownId: this.state.currentTown,
      currentTown: this.currentTown,
      visitedRealms: [...this.state.visitedRealms],
      voyages: this.state.voyages,
      level,
      xp: this.state.xp,
      learningPoints: this.state.learningPoints,
      perks: [...this.state.perks],
      trainedAttributes: { ...this.state.trainedAttributes },
      attributes: this.attributes(),
      kindledCount,
      completedQuests,
      totalQuests: SIX_REALMS_QUESTS.length,
      completedBridging,
      totalBridging: SIX_REALMS_QUESTS.filter((q) => q.kind === 'bridging').length,
      trackedQuestId: this.state.trackedQuestId,
      trackedQuest: QUEST_BY_ID.get(this.state.trackedQuestId) ?? null,
      quests: { ...this.state.quests },
      choices: { ...this.state.choices },
      rolls: { ...this.state.rolls },
      standing: { ...this.state.standing },
      continentStandings,
      seenCinematics: [...this.state.seenCinematics],
    };
  }
}
