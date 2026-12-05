// The kit's shared materials. Every model names its materials from this list, so an engine can map each name once to
// its own cel-shaded material. `lit` is the colour in light (sRGB); `shade` is the colour on the side away from it,
// darker and cooler, for a one-step cel shader. `glow` marks a material that gives light: `true` for a light source,
// a number below 1 for a surface that is faintly luminous but still takes shading (its emissive strength).

export const MATERIALS = {
  WoodLight: { lit: '#d9a466', note: 'Sawn and split faces, planks, handles' },
  Wood: { lit: '#a8713f', note: 'Timber, posts, carts, frames' },
  WoodDark: { lit: '#6e452a', note: 'Beams, tarred and old timber, iron-bound edges' },
  Bark: { lit: '#7b5337', note: 'Broadleaf bark' },
  BarkPine: { lit: '#8c5b3a', note: 'Pine and fir bark' },
  BirchBark: { lit: '#efe9da', note: 'Birch bark' },
  BirchMark: { lit: '#3d3936', note: 'Birch bark marks, charcoal' },
  Driftwood: { lit: '#cbbda4', note: 'Sea-bleached wood' },
  LeafOak: { lit: '#79b443', note: 'Oak and broadleaf crowns' },
  LeafOakDeep: { lit: '#5c9b39', note: 'The inner, shaded clumps of a broadleaf crown' },
  LeafPine: { lit: '#3f8452', note: 'Pine and fir needles' },
  LeafBirch: { lit: '#b6d258', note: 'Birch crowns' },
  LeafApple: { lit: '#6caf48', note: 'Orchard crowns' },
  Apple: { lit: '#db4630', note: 'Apples' },
  Moss: { lit: '#86ab43', note: 'Moss on logs and stones' },
  Grass: { lit: '#8cc24d', note: 'Tufts and turf' },
  Stone: { lit: '#b5b1a8', note: 'Granite boulders, well and wall stone' },
  StoneDark: { lit: '#84807a', note: 'Shaded and weathered stone, mortar joints' },
  Sandstone: { lit: '#d6b98d', note: 'Quarry stone, cut blocks' },
  SandstoneDeep: { lit: '#b9946a', note: 'Bedding planes and weathered quarry stone' },
  Cobble: { lit: '#a8a297', note: 'Cobbles and paving' },
  Plaster: { lit: '#f2e7d0', note: 'Wattle and daub walls' },
  Thatch: { lit: '#dbb767', note: 'Thatch, straw, sheaves' },
  Shingle: { lit: '#9c5f40', note: 'Split-wood shingles' },
  Iron: { lit: '#646a72', note: 'Iron fittings, tools, hoops' },
  IronDark: { lit: '#41464d', note: 'Forged iron, the anvil' },
  Steel: { lit: '#b9c0c6', note: 'Edges and blades' },
  Copper: { lit: '#d58451', note: 'Copper' },
  Verdigris: { lit: '#5bb7a3', note: 'Copper ore crystals' },
  Rust: { lit: '#b7633b', note: 'Iron ore, rust' },
  Gold: { lit: '#ebbd4c', note: 'The Hegemony crest, lantern brass' },
  Bronze: { lit: '#c08b40', note: 'Bells, buckles' },
  Plum: { lit: '#76315f', note: 'Hegemony cloth' },
  Linen: { lit: '#eee4cc', note: 'Linen, paper notices, sacking' },
  Canvas: { lit: '#ddcfa8', note: 'Wagon hoods, tents, awnings' },
  ClothRed: { lit: '#b9473a', note: 'Dyed cloth, awning stripes' },
  ClothBlue: { lit: '#4d7aa3', note: 'Dyed cloth, the loom' },
  Leather: { lit: '#935f3c', note: 'Leather, grips, straps' },
  Hide: { lit: '#c99c6c', note: 'Hides on the rack' },
  Rope: { lit: '#cfac6d', note: 'Rope and twine' },
  Coal: { lit: '#302c2a', note: 'Coal, soot, burnt wood' },
  Clay: { lit: '#c3734d', note: 'Clay, kiln, pots' },
  Soil: { lit: '#7d5c40', note: 'Tilled earth, clay banks' },
  Sand: { lit: '#ead8a5', note: 'Beach sand' },
  Wheat: { lit: '#eac85f', note: 'Ripe ears' },
  WheatStem: { lit: '#c8a855', note: 'Stalks' },
  MushroomCap: { lit: '#cf4c3a', note: 'Mushroom caps' },
  MushroomStem: { lit: '#f3e9d5', note: 'Mushroom stems, cap spots' },
  Herb: { lit: '#63a855', note: 'Herbs' },
  FlowerYellow: { lit: '#f2d35b', note: 'Flowers' },
  FlowerViolet: { lit: '#9d7bcb', note: 'Flowers' },
  Reed: { lit: '#a5ba5e', note: 'Reeds' },
  Cattail: { lit: '#7c4c2f', note: 'Reed heads' },
  Water: { lit: '#5ab8d4', note: 'Water in a well or sluice' },
  Glass: { lit: '#3f5568', note: 'Window panes by day' },
  CaveStone: { lit: '#4a6380', note: 'Wet cave rock in the grotto' },
  CaveMoss: { lit: '#2f8f93', note: 'Cave moss and lichen' },
  CapNight: { lit: '#4c9fdc', glow: 0.55, note: 'Glowcap tops, luminous' },
  CapViolet: { lit: '#8a62d0', glow: 0.55, note: 'Violet glowcap tops, luminous' },
  CapAmber: { lit: '#d99456', glow: 0.5, note: 'Amber glowcap tops, luminous' },
  StemPale: { lit: '#a9c4d8', glow: 0.2, note: 'Glowcap stems, faintly luminous' },
  LurkerBlue: { lit: '#2d5fa0', note: 'The wellkeeper’s hide' },
  NewtBlue: { lit: '#3f8bbd', note: 'The glowfin newt' },
  Foam: { lit: '#d9f4fb', note: 'Foam and splash' },
  Ember: { lit: '#ff7b20', glow: true, note: 'Coals and embers' },
  GlowCyan: { lit: '#86e6ff', glow: true, note: 'Glowcap gills and cave lights' },
  GlowViolet: { lit: '#cc93ff', glow: true, note: 'Violet glow: gills, frills, spines' },
  GlowAmber: { lit: '#ffc070', glow: true, note: 'Amber glow: gills, lantern, the wellkeeper’s eye' },
  SpiritGlow: { lit: '#f3f8ff', glow: true, note: 'Grove spirits' },
  Flame: { lit: '#ffc548', glow: true, note: 'Flames, lantern light' },
  // People and creatures. Skin, hair and dyes follow the residents' looks in data/game/residents.json, a step brighter
  // to sit with the rest of the kit.
  SkinFair: { lit: '#efc7a0', note: 'Skin, fair' },
  SkinLight: { lit: '#e3b189', note: 'Skin, light' },
  SkinTan: { lit: '#d4a07a', note: 'Skin, tan' },
  SkinBrown: { lit: '#c38e68', note: 'Skin, brown' },
  Eye: { lit: '#2c2530', note: 'Eyes' },
  HairBlack: { lit: '#34302f', note: 'Hair, black' },
  HairDark: { lit: '#4f3a2b', note: 'Hair, dark brown' },
  HairBrown: { lit: '#6e4f37', note: 'Hair, brown' },
  HairAuburn: { lit: '#94592f', note: 'Hair, auburn' },
  HairAsh: { lit: '#7f7b74', note: 'Hair, greying' },
  HairGrey: { lit: '#aeaaa2', note: 'Hair, grey' },
  DyeTeal: { lit: '#5e8c88', note: 'Reed-dyed wool: the wanderer’s tunic' },
  DyeSea: { lit: '#47788a', note: 'Sea-blue wool: the wanderer’s cloak' },
  DyeMoss: { lit: '#619867', note: 'League green' },
  DyeForest: { lit: '#58664c', note: 'Hunter’s and toll-jumper’s green' },
  DyeOlive: { lit: '#7d8060', note: 'Grey-green work wool' },
  DyeOchre: { lit: '#d6b363', note: 'Ochre and mustard' },
  DyeKhaki: { lit: '#b9a76a', note: 'Undyed and khaki wool, padding' },
  DyeUmber: { lit: '#8c6645', note: 'Brown wool, travel coats' },
  DyeMud: { lit: '#634d40', note: 'Dark brown wool and felt' },
  DyeRust: { lit: '#a05e42', note: 'Marcher rust' },
  DyeTaupe: { lit: '#85725c', note: 'Taupe work wool' },
  DyeSlate: { lit: '#6a84a8', note: 'Templar blue' },
  DyeNavy: { lit: '#4a5378', note: 'Navy, the steward’s coat' },
  DyeCharcoal: { lit: '#4b4a52', note: 'Charcoal and ash wool' },
  DyeAsh: { lit: '#9c9ca4', note: 'Ash grey' },
  DyeGilt: { lit: '#e4d290', note: 'Pale gold trim of the Templars' },
  Fur: { lit: '#7d6553', note: 'Fur collars and trim' },
  FurPale: { lit: '#d3c7a7', note: 'Pale fur trim' },
  BeastHide: { lit: '#66503f', note: 'The Thornback’s hide' },
  BeastBelly: { lit: '#a3836a', note: 'Muzzles, bellies and the inside of legs' },
  Bone: { lit: '#ece0c2', note: 'Spines, tusks, claws' },
};

const channel = (hex, i) => parseInt(hex.slice(1 + 2 * i, 3 + 2 * i), 16) / 255;
const toLinear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const toHex = (rgb) => '#' + rgb.map((c) => Math.round(Math.min(1, Math.max(0, c)) * 255).toString(16).padStart(2, '0')).join('');

/** The shaded colour: two thirds as bright, pulled a little toward a cool violet. */
export function shadeOf(lit) {
  const rgb = [0, 1, 2].map((i) => channel(lit, i));
  const cool = [0.29, 0.27, 0.45];
  return toHex(rgb.map((c, i) => c * 0.66 * 0.85 + cool[i] * 0.15));
}

for (const [name, m] of Object.entries(MATERIALS)) {
  m.glow = m.glow === true ? 1 : m.glow ?? 0;
  m.shade = m.glow === 1 ? m.lit : shadeOf(m.lit);
}

/** The glTF material for a palette name. glTF colour factors are linear. */
export function gltfMaterial(name) {
  const m = MATERIALS[name], rgb = [0, 1, 2].map((i) => +toLinear(channel(m.lit, i)).toFixed(5));
  return {
    name: `Vale_${name}`,
    pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: 0, roughnessFactor: m.glow ? 1 : 0.9 },
    ...(m.glow ? { emissiveFactor: rgb.map((c) => +(c * m.glow).toFixed(5)) } : {}),
    extras: { cel: { lit: m.lit, shade: m.shade }, ...(m.glow ? { glow: m.glow } : {}) },
  };
}
