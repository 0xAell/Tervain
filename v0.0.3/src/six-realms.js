/**
 * Six-Realms World & Chronicle Engine for Tervain 0.0.3.
 * Connects six original continents, eighteen factions (Gothic 3 0–100% standing),
 * eighteen regional quests, six cross-continent bridging quests, and Witcher 3–calibrated
 * regional biome atmospheres into one persistent single-player chronicle.
 */

export const SIX_REALMS_SAVE_KEY = 'tervain:0.3:six-realms:1';

export const REALMS = [
  {
    id: 'ward-basin',
    act: 'Act I',
    name: 'The Ward-Basin',
    subtitle: 'Valley of the Fractured Dome',
    climate: 'Storm-slate ore basin & pine cliffs',
    portName: 'Storm-Cove Landing',
    skyPortName: 'Rim-Mast Crag',
    atlasPos: { u: 0.16, v: 0.24 },
    palette: { land: '#636d5b', ridge: '#485046', coast: '#8a917c', accent: '#79a9d6' },
    polygon: [
      [0.07, 0.17], [0.13, 0.13], [0.22, 0.14], [0.25, 0.21],
      [0.24, 0.30], [0.18, 0.34], [0.10, 0.31], [0.06, 0.24],
    ],
    peaks: [[0.14, 0.19], [0.19, 0.21], [0.13, 0.26]],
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
    name: 'Khorin Reach',
    subtitle: 'Harbor of the Wyrm-Sign',
    climate: 'North-Sea mist, timber harbor & highland farms',
    portName: 'Khorin Old Harbor',
    skyPortName: 'Citadel Sky-Tower',
    atlasPos: { u: 0.43, v: 0.22 },
    palette: { land: '#6e7e57', ridge: '#525f45', coast: '#a49b7d', accent: '#d8b46d' },
    polygon: [
      [0.34, 0.15], [0.43, 0.12], [0.51, 0.15], [0.53, 0.24],
      [0.49, 0.31], [0.40, 0.32], [0.34, 0.26],
    ],
    peaks: [[0.42, 0.17], [0.47, 0.20]],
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
    name: 'The Mainland · Bellwether Vale',
    subtitle: 'The Three Crowns War',
    climate: 'Golden river vale, frost peaks & ochre deserts',
    portName: 'Westbank Wharf',
    skyPortName: 'Rimeward Sky-Tower',
    atlasPos: { u: 0.50, v: 0.53 },
    palette: { land: '#748758', ridge: '#586246', coast: '#b4a379', accent: '#e7c47a' },
    polygon: [
      [0.35, 0.43], [0.46, 0.39], [0.60, 0.40], [0.65, 0.49],
      [0.62, 0.62], [0.51, 0.66], [0.39, 0.63], [0.33, 0.54],
    ],
    peaks: [[0.48, 0.43], [0.55, 0.45], [0.43, 0.50], [0.57, 0.55]],
    landmark: 'bell',
    summary:
      'Heartland of the Known Sea—where Bellwether Crossing, Alder Basin, snowy Rimeward Heights, and the sun-baked Saltward Expanse stand between Orc war-clans, Free-Rebels, and the Water-Court.',
    atmosphere: {
      blend: 0.0, // Exact Bellwether Vale 0.0.3 golden baseline!
      sky: '#7ca7b5',
      mist: '#c5d7cf',
      fill: '#ddebe9',
      ground: '#5d664f',
      sun: '#fff1d4',
      rim: '#a9ced6',
      cloudTint: '#f7f5f0',
      cloudDensity: 0.36,
      scatter: 0.24,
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
    name: 'Caldera Isle',
    subtitle: 'Silence of the Gods',
    climate: 'Volcanic peak, amber monastery & storm cliffs',
    portName: 'Caldera Harbor',
    skyPortName: 'Volcano Peak Mooring',
    atlasPos: { u: 0.20, v: 0.64 },
    palette: { land: '#7c6551', ridge: '#543c32', coast: '#a48a6b', accent: '#f08d49' },
    polygon: [
      [0.11, 0.56], [0.19, 0.52], [0.28, 0.56], [0.30, 0.66],
      [0.24, 0.75], [0.14, 0.74], [0.09, 0.66],
    ],
    peaks: [[0.20, 0.61], [0.23, 0.65]],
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
    name: 'The Pale Archipelagos',
    subtitle: 'The Dark Waters',
    climate: 'Sun-bleached coral coves & turquoise sea lanes',
    portName: 'Salt-Cove Anchorage',
    skyPortName: 'Tradewind Beacon',
    atlasPos: { u: 0.68, v: 0.80 },
    palette: { land: '#8d9b67', ridge: '#65754a', coast: '#d9c99e', accent: '#4cc3be' },
    polygon: [
      [0.57, 0.74], [0.65, 0.71], [0.74, 0.74], [0.78, 0.82],
      [0.72, 0.89], [0.61, 0.88], [0.55, 0.82],
    ],
    peaks: [[0.66, 0.78], [0.72, 0.81]],
    islets: [[0.54, 0.86, 0.022], [0.79, 0.76, 0.019], [0.76, 0.88, 0.016]],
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
    name: 'The Rift Isles',
    subtitle: 'The Soul-Tide Convergence',
    climate: 'Twilight fog archipelagos & astral sky-spires',
    portName: 'Fog-Pier Anchorage',
    skyPortName: 'Astral Sky-Spire',
    atlasPos: { u: 0.84, v: 0.36 },
    palette: { land: '#55546c', ridge: '#38364d', coast: '#827e96', accent: '#b78cf2' },
    polygon: [
      [0.75, 0.25], [0.85, 0.22], [0.92, 0.29], [0.93, 0.42],
      [0.86, 0.49], [0.76, 0.45], [0.73, 0.34],
    ],
    peaks: [[0.84, 0.31], [0.88, 0.38], [0.80, 0.39]],
    islets: [[0.73, 0.49, 0.017], [0.93, 0.23, 0.015]],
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
  // === ACT I: WARD-BASIN (3 regional quests) ===
  {
    id: 'wb-three-camps',
    realm: 'ward-basin',
    kind: 'regional',
    title: 'Oath of the Three Camps',
    giver: 'Foreman Darek (Free Shafts)',
    summary: 'Earn the trust of the Iron Keep, Mire-Reed Brotherhood, or Free Shaft Miners to gain passage into the deepest ore gallery.',
    choices: [
      { id: 'back-miners', label: 'Arm the Free Shaft diggers', reward: '+18 Free Shaft Miners · +6 Iron Keep tension', standing: { 'free-shafts': 18, 'iron-keep': -4 } },
      { id: 'broker-truce', label: 'Broker an ore-ration truce across all three camps', reward: '+12 all Ward-Basin factions', standing: { 'iron-keep': 12, 'mire-reed': 12, 'free-shafts': 12 } },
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
      { id: 'attune-mire', label: 'Attune the stones with Mire-Reed chants', reward: '+18 Mire-Reed Brotherhood', standing: { 'mire-reed': 18 } },
      { id: 'deliver-keep', label: 'Seal the stones inside Iron Keep vaults', reward: '+16 Iron Keep Wardens', standing: { 'iron-keep': 16 } },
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
      { id: 'shatter-altar', label: 'Shatter the resonance altar cleanly', reward: '+16 Free Shafts · +14 Mire-Reed', standing: { 'free-shafts': 16, 'mire-reed': 14 } },
    ],
  },

  // === ACT II: KHORIN REACH (3 regional quests) ===
  {
    id: 'kr-harbor-charter',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Citizen of Khorin Old Harbor',
    giver: 'Harbormaster Halden',
    summary: 'Apprentice with a harbor smith, alchemist, or shipwright to earn an upper-quarter writ and inspect the paladins’ manifest.',
    choices: [
      { id: 'guild-writ', label: 'Earn the shipwright’s charter honestly', reward: '+16 Harbor Paladins · +10 Hearth Circle', standing: { 'harbor-paladins': 16, 'hearth-circle': 10 } },
      { id: 'merc-pact', label: 'Side with the Highland Free-Mercenaries on the farm road', reward: '+20 Highland Free-Mercenaries', standing: { 'highland-mercs': 20, 'harbor-paladins': -4 } },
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
      { id: 'reforge-eye', label: 'Restore the Hearth-Eye at the monastery circle', reward: '+20 Circle of the Hearth-Flame', standing: { 'hearth-circle': 20 } },
    ],
  },
  {
    id: 'kr-wyrm-pass',
    realm: 'khorin-reach',
    kind: 'regional',
    title: 'Ashes Above the Pass',
    giver: 'Commander Valen (Harbor Paladins)',
    summary: 'Drive the awakened Ash-Wyrms from the northern cliffs so the harbor lanes can reopen to the Mainland.',
    choices: [
      { id: 'slay-wyrms', label: 'Lead the combined harbor & mercenary vanguard', reward: '+16 Harbor Paladins · +16 Highland Mercenaries', standing: { 'harbor-paladins': 16, 'highland-mercs': 16 } },
    ],
  },

  // === ACT III: MAINLAND — BELLWETHER VALE (3 regional quests) ===
  {
    id: 'ml-westbank-crossing',
    realm: 'mainland',
    kind: 'regional',
    title: 'Hold the Bellwether Crossing',
    giver: 'Reeve Elowen (Westbank)',
    summary: 'Repair the spring-flood bridge, steady the market supply, and decide how Westbank and Rillford answer the Mainland war.',
    choices: [
      { id: 'free-accord', label: 'Swear the Westbank & Alder Accord', reward: '+18 Westbank & Alder Accord', standing: { 'westbank-accord': 18 } },
      { id: 'clan-parley', label: 'Parley safe-passage tribute with the Rimeward War-Clans', reward: '+16 Rimeward Clans · +8 Westbank', standing: { 'rimeward-clans': 16, 'westbank-accord': 8 } },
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
      { id: 'relight-furnace', label: 'Relight the Great Frost-Furnace', reward: '+22 Rimeward Orc & Frost Clans', standing: { 'rimeward-clans': 22 } },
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
      { id: 'share-cisterns', label: 'Inscribe shared rotation rights on the Water-Court stone', reward: '+22 Saltward Water-Court · +8 Westbank', standing: { 'saltward-court': 22, 'westbank-accord': 8 } },
    ],
  },

  // === ACT IV: CALDERA ISLE (3 regional quests) ===
  {
    id: 'ci-harbor-storm',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'Break the Harbor Curfew',
    giver: 'Shipwright Tomas (Caldera Harbor)',
    summary: 'Slip past the Amber Order’s curfew patrols to uncover why supply ships are vanishing inside the volcanic fog.',
    choices: [
      { id: 'aid-guild', label: 'Open secret harbor beacons for the Guild', reward: '+18 Caldera Harbor Guild', standing: { 'caldera-guild': 18 } },
      { id: 'aid-marsh', label: 'Carry the manifest up to the Marsh Freeholders', reward: '+18 Marsh Freeholders', standing: { 'marsh-freeholders': 18 } },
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
      { id: 'present-order', label: 'Lay the five discs on the Monastery lectern', reward: '+20 Monastery of the Amber Order', standing: { 'amber-order': 20 } },
    ],
  },
  {
    id: 'ci-fire-colossus',
    realm: 'caldera-isle',
    kind: 'regional',
    title: 'The Vault Beneath the Caldera',
    giver: 'Prior Casten & Marsh Elder Ren',
    summary: 'Descend into the smoking lava chamber and bind the Fire-Colossus before the volcano buries the harbor.',
    choices: [
      { id: 'bind-colossus', label: 'Seal the Fire-Colossus in obsidian rings', reward: '+16 Amber Order · +14 Marsh Freeholders · +10 Guild', standing: { 'amber-order': 16, 'marsh-freeholders': 14, 'caldera-guild': 10 } },
    ],
  },

  // === ACT V: PALE ARCHIPELAGOS (3 regional quests) ===
  {
    id: 'pa-salt-cove-crews',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Parley of the Salt-Cove Captains',
    giver: 'Captain Maren Red-Sail',
    summary: 'Unite three feuding corsair crews and recover their stolen powder kegs from the Crown Sugar-Garrison.',
    choices: [
      { id: 'unite-captains', label: 'Raise the Free Captains’ accord banner', reward: '+20 Free Captains of Salt-Cove', standing: { 'free-captains': 20 } },
      { id: 'charter-crown', label: 'Negotiate legal privateer letters with the Crown Garrison', reward: '+16 Crown Sugar-Garrison · +10 Free Captains', standing: { 'sugar-garrison': 16, 'free-captains': 10 } },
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
      { id: 'weave-relics', label: 'Weave the four relics into a bone-and-brass harpoon', reward: '+22 Reef Tide-Weavers', standing: { 'tide-weavers': 22 } },
    ],
  },
  {
    id: 'pa-sea-colossus',
    realm: 'pale-archipelago',
    kind: 'regional',
    title: 'Broadside for the Sea-Colossus',
    giver: 'Captain Maren & Tide-Weaver Omana',
    summary: 'Sail into the storm-wall outside Salt-Cove and break the Leviathan’s hold on the southern trade winds.',
    choices: [
      { id: 'break-leviathan', label: 'Strike the Leviathan with the Tidal Harpoon', reward: '+18 Free Captains · +16 Tide-Weavers', standing: { 'free-captains': 18, 'tide-weavers': 16 } },
    ],
  },

  // === ACT VI: RIFT ISLES (3 regional quests) ===
  {
    id: 'ri-bastion-oath',
    realm: 'rift-isles',
    kind: 'regional',
    title: 'Lanterns Along the Fog-Pier',
    giver: 'Warden-Captain Ilian (Rift-Hunters)',
    summary: 'Relight the three silver-glass fog beacons so incoming ships and sky-barges are not dragged into the twilight shoals.',
    choices: [
      { id: 'light-beacons', label: 'Kindle all three silver-glass beacons', reward: '+18 Rift-Hunters · +14 Sky-Corsairs', standing: { 'rift-hunters': 18, 'sky-corsairs': 14 } },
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
      { id: 'tune-pylons', label: 'Harmonic-lock the sky-spire anchors', reward: '+22 Crystal Guardians · +10 Sky-Corsairs', standing: { 'crystal-guardians': 22, 'sky-corsairs': 10 } },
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
      { id: 'seal-shade', label: 'Bind the Shade-Lord beneath the crystal ring', reward: '+20 Rift-Hunters · +16 Crystal Guardians', standing: { 'rift-hunters': 20, 'crystal-guardians': 16 } },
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
      { id: 'deliver-shard', label: 'Deliver the Dome Shard at Khorin Reach', reward: '+14 Free Shafts · +14 Hearth Circle · Unlocks Khorin sea-ward', standing: { 'free-shafts': 14, 'hearth-circle': 14 } },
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
    choices: [
      { id: 'sail-bellwether', label: 'Log the Bellwether manifest at Westbank Wharf', reward: '+15 Harbor Paladins · +15 Westbank Accord', standing: { 'harbor-paladins': 15, 'westbank-accord': 15 } },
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
      { id: 'present-bell-echo', label: 'Strike the Mainland bell-tone in Caldera’s sanctuary', reward: '+14 Westbank Accord · +16 Amber Order', standing: { 'westbank-accord': 14, 'amber-order': 16 } },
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
      { id: 'deliver-obsidian', label: 'Deliver quenched Caldera basalt to Salt-Cove', reward: '+14 Caldera Guild · +16 Free Captains', standing: { 'caldera-guild': 14, 'free-captains': 16 } },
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
    choices: [
      { id: 'chart-rift-lane', label: 'Pin the Soul-Tide bearing onto the Rift Spire chart', reward: '+16 Tide-Weavers · +16 Sky-Corsairs', standing: { 'tide-weavers': 16, 'sky-corsairs': 16 } },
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
      { id: 'seal-concord', label: 'Sound the Six-Realm Concord across sea and sky', reward: '+12 standing across all six continents · Grand Finale Cinematic', standing: { 'free-shafts': 12, 'harbor-paladins': 12, 'westbank-accord': 12, 'amber-order': 12, 'free-captains': 12, 'rift-hunters': 12 } },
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

function defaultState() {
  const standing = {};
  for (const realm of REALMS) {
    for (const faction of realm.factions) {
      standing[faction.id] = faction.base;
    }
  }
  const quests = {};
  for (const q of SIX_REALMS_QUESTS) {
    // Open initial quests in every continent + first three bridging chains immediately discoverable
    quests[q.id] = q.id === 'ml-westbank-crossing' || q.id === 'bridge-silent-echo' ? 'active' : 'available';
  }
  return {
    version: 1,
    currentRealm: 'mainland',
    visitedRealms: ['mainland'],
    standing,
    quests,
    choices: {},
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
      if (parsed.choices && typeof parsed.choices === 'object') {
        base.choices = { ...parsed.choices };
      }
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
    if (!realm) return { score: 0, tier: realmStandingTier(0), factions: [] };
    const factions = realm.factions.map((f) => {
      const score = clampPct(this.state.standing[f.id] ?? f.base);
      return { ...f, score, tier: realmStandingTier(score) };
    });
    const score = clampPct(factions.reduce((sum, f) => sum + f.score, 0) / factions.length);
    return { score, tier: realmStandingTier(score), factions };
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

  resolveQuest(questId, choiceId) {
    const check = this.canCompleteQuest(questId);
    if (!check.ok) return { ok: false, reason: check.reason };
    const quest = QUEST_BY_ID.get(questId);
    const choice = quest.choices.find((c) => c.id === choiceId) ?? quest.choices[0];
    if (!choice) return { ok: false, reason: 'No valid resolution choice.' };

    this.state.quests[questId] = 'completed';
    this.state.choices[questId] = choice.id;
    const standingDeltas = [];
    for (const [factionId, delta] of Object.entries(choice.standing ?? {})) {
      if (Object.hasOwn(this.state.standing, factionId)) {
        const before = this.state.standing[factionId];
        const after = clampPct(before + delta);
        this.state.standing[factionId] = after;
        standingDeltas.push({ factionId, delta: after - before, score: after });
      }
    }
    // Automatically track next active/available bridging quest if the tracked one just finished
    if (this.state.trackedQuestId === questId) {
      const next = SIX_REALMS_QUESTS.find(
        (q) => q.kind === 'bridging' && this.state.quests[q.id] !== 'completed',
      ) ?? SIX_REALMS_QUESTS.find((q) => this.state.quests[q.id] !== 'completed');
      this.state.trackedQuestId = next?.id ?? questId;
    }
    this.save();
    this.emit({ type: 'quest-completed', questId, choiceId: choice.id, standingDeltas });
    return {
      ok: true,
      quest,
      choice,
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
    if (firstVisit) this.state.visitedRealms.push(realmId);
    if (changed || vesselId) this.state.voyages += 1;
    // Automatically activate first available regional quest on arrival
    const localStarter = SIX_REALMS_QUESTS.find(
      (q) => q.realm === realmId && q.kind === 'regional' && this.state.quests[q.id] === 'available',
    );
    if (localStarter) this.state.quests[localStarter.id] = 'active';
    this.save();
    this.emit({ type: 'realm-arrival', realmId, vesselId, firstVisit });
    return { realm, firstVisit, voyages: this.state.voyages };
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
    return {
      currentRealmId: this.state.currentRealm,
      currentRealm: this.currentRealm,
      visitedRealms: [...this.state.visitedRealms],
      voyages: this.state.voyages,
      completedQuests,
      totalQuests: SIX_REALMS_QUESTS.length,
      completedBridging,
      totalBridging: SIX_REALMS_QUESTS.filter((q) => q.kind === 'bridging').length,
      trackedQuestId: this.state.trackedQuestId,
      trackedQuest: QUEST_BY_ID.get(this.state.trackedQuestId) ?? null,
      quests: { ...this.state.quests },
      choices: { ...this.state.choices },
      standing: { ...this.state.standing },
      continentStandings,
      seenCinematics: [...this.state.seenCinematics],
    };
  }
}
