// Keep the original material names and usage notes for existing kit importers.
import art from '../../v0.0.1190/art/vale.json' with { type: 'json' };
import { channels, linear } from '../../v0.0.1190/art/paint.mjs';

const uses = {
  WoodLight: 'Sawn and split faces, planks, handles',
  Wood: 'Timber, posts, carts, frames',
  WoodDark: 'Beams, tarred and old timber, iron-bound edges',
  Bark: 'Broadleaf bark',
  BarkPine: 'Pine and fir bark',
  BirchBark: 'Birch bark',
  BirchMark: 'Birch bark marks, charcoal',
  Driftwood: 'Sea-bleached wood',
  LeafOak: 'Oak and broadleaf crowns',
  LeafOakDeep: 'The inner, shaded clumps of a broadleaf crown',
  LeafPine: 'Pine and fir needles',
  LeafBirch: 'Birch crowns',
  LeafApple: 'Orchard crowns',
  Apple: 'Apples',
  Moss: 'Moss on logs and stones',
  Grass: 'Tufts and turf',
  Stone: 'Granite boulders, well and wall stone',
  StoneDark: 'Shaded and weathered stone, mortar joints',
  Sandstone: 'Quarry stone, cut blocks',
  SandstoneDeep: 'Bedding planes and weathered quarry stone',
  Cobble: 'Cobbles and paving',
  Plaster: 'Wattle and daub walls',
  Thatch: 'Thatch, straw, sheaves',
  Shingle: 'Split-wood shingles',
  Iron: 'Iron fittings, tools, hoops',
  IronDark: 'Forged iron, the anvil',
  Steel: 'Edges and blades',
  Copper: 'Copper',
  Verdigris: 'Copper ore crystals',
  Rust: 'Iron ore, rust',
  Gold: 'The Hegemony crest, lantern brass',
  Bronze: 'Bells, buckles',
  Plum: 'Hegemony cloth',
  Linen: 'Linen, paper notices, sacking',
  Canvas: 'Wagon hoods, tents, awnings',
  ClothRed: 'Dyed cloth, awning stripes',
  ClothBlue: 'Dyed cloth, the loom',
  Leather: 'Leather, grips, straps',
  Hide: 'Hides on the rack',
  Rope: 'Rope and twine',
  Coal: 'Coal, soot, burnt wood',
  Clay: 'Clay, kiln, pots',
  Soil: 'Tilled earth, clay banks',
  Sand: 'Beach sand',
  Wheat: 'Ripe ears',
  WheatStem: 'Stalks',
  MushroomCap: 'Mushroom caps',
  MushroomStem: 'Mushroom stems, cap spots',
  Herb: 'Herbs',
  FlowerYellow: 'Flowers',
  FlowerViolet: 'Flowers',
  Reed: 'Reeds',
  Cattail: 'Reed heads',
  Water: 'Water in a well or sluice',
  Glass: 'Window panes by day',
  CaveStone: 'Wet cave rock in the grotto',
  CaveMoss: 'Cave moss and lichen',
  CapNight: 'Glowcap tops, luminous',
  CapViolet: 'Violet glowcap tops, luminous',
  CapAmber: 'Amber glowcap tops, luminous',
  StemPale: 'Glowcap stems, faintly luminous',
  LurkerBlue: 'The wellkeeper’s hide',
  NewtBlue: 'The glowfin newt',
  Foam: 'Foam and splash',
  Ember: 'Coals and embers',
  GlowCyan: 'Glowcap gills and cave lights',
  GlowViolet: 'Violet glow: gills, frills, spines',
  GlowAmber: 'Amber glow: gills, lantern, the wellkeeper’s eye',
  SpiritGlow: 'Grove spirits',
  Flame: 'Flames, lantern light',
};

export function shadeOf(lit) {
  const cool = channels(art.environment.ink);
  return '#' + channels(lit).map((c, i) =>
    Math.round(255 * (c * 0.69 + cool[i] * 0.15)).toString(16).padStart(2, '0'),
  ).join('');
}

export const MATERIALS = Object.fromEntries(Object.entries(uses).map(([name, note]) => {
  const { color: lit, finish, glow = 0 } = art.swatches[name];
  return [name, { lit, shade: glow === 1 ? lit : shadeOf(lit), glow, note, ...art.finishes[finish] }];
}));

export function gltfMaterial(name) {
  const m = MATERIALS[name], rgb = channels(m.lit).map((v) => +linear(v).toFixed(5));
  return {
    name: 'Vale_' + name,
    pbrMetallicRoughness: { baseColorFactor: [...rgb, 1], metallicFactor: m.metalness, roughnessFactor: m.roughness },
    ...(m.glow ? { emissiveFactor: rgb.map((c) => +(c * m.glow).toFixed(5)) } : {}),
    extras: { cel: { lit: m.lit, shade: m.shade }, ...(m.glow ? { glow: m.glow } : {}) },
  };
}
