#!/usr/bin/env node
/**
 * Builds the deterministic asset, rig, animation, palette, and icon catalog for the
 * hosted Tervain Asset & Animation Studio (`editor/src/generated/catalog.json`).
 *
 *   node editor/tools/build-catalog.mjs          write catalog.json
 *   node editor/tools/build-catalog.mjs --check  verify catalog.json matches disk
 */
import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const editorRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const repoRoot = path.resolve(editorRoot, '..');
const outFile = path.join(editorRoot, 'src', 'generated', 'catalog.json');

const ALLOWED_PREFIXES = [
  'public/models/',
  'assets/models/vale-kit/',
  'v0.0.1190/assets/models/glb/',
  'v0.0.1190/public/',
  'v0.0.1150/public/models/',
];

function readJson(relPath) {
  return JSON.parse(fs.readFileSync(path.join(repoRoot, relPath), 'utf8'));
}

function titleFromSlug(slug) {
  return slug
    .replace(/^tervain_(?:hero|npc|enemy)_/, '')
    .replace(/^tervain_/, '')
    .replace(/-\d{8,}$/, '')
    .replace(/[-_]+/g, ' ')
    .replace(/\b\w/g, (ch) => ch.toUpperCase());
}

/** Parse a GLB binary header and JSON chunk without decoding geometry buffers. */
function inspectGlbHeader(relPath) {
  const full = path.join(repoRoot, relPath);
  const bytes = fs.readFileSync(full);
  if (
    bytes.length < 20 ||
    bytes.toString('ascii', 0, 4) !== 'glTF' ||
    bytes.readUInt32LE(4) !== 2 ||
    bytes.readUInt32LE(16) !== 0x4e4f534a
  ) {
    throw new Error(`Invalid GLB binary header: ${relPath}`);
  }
  const jsonLength = bytes.readUInt32LE(12);
  const gltf = JSON.parse(bytes.toString('utf8', 20, 20 + jsonLength));
  let triangles = 0;
  let vertices = 0;
  for (const mesh of gltf.meshes ?? []) {
    for (const prim of mesh.primitives ?? []) {
      const posIdx = prim.attributes?.POSITION;
      const posAcc = posIdx !== undefined ? gltf.accessors?.[posIdx] : null;
      if (posAcc?.count) vertices += posAcc.count;
      if (prim.indices !== undefined) {
        const idxAcc = gltf.accessors?.[prim.indices];
        if (idxAcc?.count) triangles += Math.floor(idxAcc.count / 3);
      } else if (posAcc?.count) {
        triangles += Math.floor(posAcc.count / 3);
      }
    }
  }
  const clips = (gltf.animations ?? []).map((anim, index) => anim.name || `Clip_${index + 1}`);
  const bones = (gltf.skins ?? []).reduce((sum, skin) => sum + (skin.joints?.length ?? 0), 0);
  const materials = (gltf.materials ?? []).length;
  const textures = (gltf.textures ?? []).length;
  const extensions = gltf.extensionsUsed ?? [];
  return {
    bytes: bytes.length,
    triangles,
    vertices,
    clips,
    bones,
    materials,
    textures,
    meshopt: extensions.includes('EXT_meshopt_compression'),
  };
}

export function buildEditorCatalog() {
  const trackedSet = new Set(
    execFileSync('git', ['ls-files', '-z'], { cwd: repoRoot, maxBuffer: 128 * 1024 * 1024 })
      .toString()
      .split('\0')
      .filter(Boolean),
  );

  const assertTrackedAsset = (relPath) => {
    if (!ALLOWED_PREFIXES.some((prefix) => relPath.startsWith(prefix))) {
      throw new Error(`Asset path outside allowed editor prefixes: ${relPath}`);
    }
    if (!trackedSet.has(relPath)) {
      throw new Error(`Editor catalog references untracked file: ${relPath}`);
    }
    if (!fs.existsSync(path.join(repoRoot, relPath))) {
      throw new Error(`Editor catalog file missing on disk: ${relPath}`);
    }
  };

  const licenseLedger = readJson('public/model-licenses.json');
  const licenseByPath = new Map(
    (licenseLedger.assets ?? []).map((entry) => [
      entry.file,
      entry.license?.spdx ?? `LicenseRef-${entry.license?.evidenceStatus ?? 'Recorded'}`,
    ]),
  );

  const npcManifest = readJson('public/models/npcs/manifest.json');
  const motionManifest = readJson('public/models/npcs/motion/clips.json');
  const valeKit = readJson('assets/models/vale-kit/kit.json');
  const wrSlots = readJson('v0.0.1190/models.json');
  const wrCast = readJson('v0.0.1190/assets/models/cast-manifest.json');
  const wrWorldModels = readJson('v0.0.1190/assets/models/manifest.json');
  const furnitureManifest = readJson('public/models/craft/furniture/manifest.json');

  // Index Witness Roads slot usage by source path for target heights, role clips, and emitters.
  const slotBySource = new Map();
  for (const [slotName, spec] of Object.entries(wrSlots)) {
    if (spec?.source && !slotBySource.has(spec.source)) {
      slotBySource.set(spec.source, { slotName, ...spec });
    }
  }

  const assets = [];
  const seenPaths = new Set();

  function addAsset(entry) {
    assertTrackedAsset(entry.repoPath);
    if (entry.rigPath) assertTrackedAsset(entry.rigPath);
    if (seenPaths.has(entry.repoPath)) return;
    seenPaths.add(entry.repoPath);

    const glb = inspectGlbHeader(entry.repoPath);
    const slot = slotBySource.get(entry.repoPath);
    const license =
      entry.license ??
      licenseByPath.get(entry.repoPath) ??
      (entry.repoPath.startsWith('assets/models/vale-kit/') || entry.repoPath.startsWith('v0.0.1190/')
        ? 'LicenseRef-Tervain-Original'
        : 'Recorded in model-licenses.json');

    assets.push({
      id: entry.id,
      title: entry.title,
      category: entry.category,
      edition: entry.edition,
      repoPath: entry.repoPath,
      rigKind: entry.rigKind ?? (glb.bones > 0 || glb.clips.length > 0 ? 'embedded' : 'static'),
      ...(entry.rigPath ? { rigPath: entry.rigPath } : {}),
      targetHeight: entry.targetHeight ?? slot?.height ?? null,
      ...(entry.slotName || slot?.slotName ? { slotName: entry.slotName ?? slot.slotName } : {}),
      description: entry.description ?? '',
      license,
      bytes: glb.bytes,
      triangles: glb.triangles,
      vertices: glb.vertices,
      materials: glb.materials,
      textures: glb.textures,
      bones: entry.bones ?? glb.bones,
      clips: entry.clips ?? glb.clips,
      ...(entry.roleClips || slot?.clips ? { roleClips: entry.roleClips ?? slot.clips } : {}),
      ...(entry.footprint?.length ? { footprint: entry.footprint } : {}),
      ...(entry.emitters?.length || slot?.emitters?.length ? { emitters: entry.emitters ?? slot.emitters } : {}),
      ...(entry.authoredBounds ? { authoredBounds: entry.authoredBounds } : {}),
      flags: {
        ...(glb.meshopt ? { meshopt: true } : {}),
        ...(entry.flags ?? {}),
      },
    });
  }

  // 1. Primary Bellwether Vale Hero (Weathered Wanderer with embedded Mixamo clips).
  addAsset({
    id: 'vale-hero-weathered-wanderer',
    title: 'Weathered Wanderer (Main Hero)',
    category: 'heroes-cast',
    edition: '0.0.1146 · Bellwether Vale',
    repoPath: 'public/models/hero/weathered-wanderer-hero-sealed.glb',
    rigKind: 'embedded',
    targetHeight: 1.899,
    roleClips: {
      idle: 'Boxing_Practice',
      walk: 'Walking',
      casualWalk: 'Casual_Walk',
      run: 'Running',
      sprint: 'Run_03',
      defeat: 'Dead',
    },
    description: 'Sealed Bellwether Vale playable hero with Mixamo humanoid skeleton, dual-quaternion skinning compatibility, and locomotion/combat clips.',
  });

  // 2. Witness Roads Cast (4 heroes, 7 canon NPCs, 7 tactical enemies).
  for (const actor of wrCast.actors ?? []) {
    const repoPath = `v0.0.1190/assets/models/${actor.glb.path}`;
    const isEnemy = actor.category === 'enemies';
    addAsset({
      id: `wr-${actor.id.replace(/_/g, '-')}`,
      title: `${titleFromSlug(actor.id)} · ${actor.role}`,
      category: isEnemy ? 'hostiles-fauna' : 'heroes-cast',
      edition: '0.0.1190 · Witness Roads',
      repoPath,
      rigKind: 'embedded',
      bones: actor.bones,
      authoredBounds: {
        width: actor.bounds_m.width_x,
        height: actor.bounds_m.height_z,
        depth: actor.bounds_m.depth_y,
        minY: actor.bounds_m.min_z || 0,
      },
      description: actor.description,
      license: wrCast.license,
    });
  }

  // 3. Witness Roads standalone rigged public models (Traveler, Ferryman, Sentinel).
  for (const [file, meta] of [
    ['traveler.glb', { title: 'Rillford Traveler', cat: 'heroes-cast', desc: 'Default Witness Roads playable traveler rig with 6 field and combat clips.' }],
    ['ferryman.glb', { title: 'Tomas the Ferryman', cat: 'heroes-cast', desc: 'Westbank crossing keeper rig with idle and pointing dialogue clips.' }],
    ['sentinel.glb', { title: 'Bridge Sentinel', cat: 'hostiles-fauna', desc: 'Armored bridge warden rig with idle, walk, brace, cut, and fall clips.' }],
  ]) {
    addAsset({
      id: `wr-public-${file.replace('.glb', '')}`,
      title: meta.title,
      category: meta.cat,
      edition: '0.0.1190 · Witness Roads',
      repoPath: `v0.0.1190/public/models/${file}`,
      rigKind: 'embedded',
      description: meta.desc,
      license: 'LicenseRef-Tervain-Original',
    });
  }

  // 4. All 17 Bellwether Vale 24-Joint Rigged Residents (bound live to rigs/<id>.json + 40-clip residents.glb!).
  const motionRepoPath = `public/models/npcs/motion/${motionManifest.file}`;
  assertTrackedAsset(motionRepoPath);
  const residentClipNames = (motionManifest.clips ?? []).map((c) => c.name);

  for (const npc of npcManifest.assets ?? []) {
    const repoPath = `public/models/npcs/${npc.file}`;
    const rigPath = npc.rig?.file ? `public/models/npcs/${npc.rig.file}` : undefined;
    addAsset({
      id: `vale-npc-${npc.id}`,
      title: `${titleFromSlug(npc.id)} (24-Joint Resident)`,
      category: npc.id.includes('bandit') ? 'hostiles-fauna' : 'heroes-cast',
      edition: '0.0.1146 · Bellwether Vale',
      repoPath,
      rigKind: rigPath ? 'resident-24' : 'embedded',
      rigPath,
      targetHeight: Number(npc.height.toFixed(3)),
      bones: 24,
      clips: residentClipNames,
      roleClips: {
        idle: 'idle.3',
        walk: 'walk.quick',
        walkWoman: 'walk.woman',
        run: 'run.2',
        talk: 'talk.chat',
        work: 'work.counter',
        sit: 'sit.idle.m',
        attack: 'fight.attack',
        defeat: 'fight.dead',
      },
      description: `Bellwether Vale resident mesh bound at runtime to its fitted 24-joint skeleton (${npc.rig?.file ?? 'embedded'}) and retargeted 40-clip motion library.`,
    });
  }

  // 5. Grey Strand (0.0.1150) Action Prototype Rigs.
  for (const file of ['Knight.glb', 'Mage.glb', 'Skeleton_Warrior.glb', 'Skeleton_Rogue.glb', 'Skeleton_Mage.glb', 'Skeleton_Minion.glb']) {
    const repoPath = `v0.0.1150/public/models/char/${file}`;
    if (!trackedSet.has(repoPath)) continue;
    const isEnemy = file.startsWith('Skeleton_');
    addAsset({
      id: `strand-${file.replace('.glb', '').toLowerCase().replace(/_/g, '-')}`,
      title: `${titleFromSlug(file.replace('.glb', ''))} (Grey Strand)`,
      category: isEnemy ? 'hostiles-fauna' : 'heroes-cast',
      edition: '0.0.1150 · Grey Strand',
      repoPath,
      rigKind: 'embedded',
      description: 'KayKit action-combat character rig used in Tervain 0.0.1150 (The Grey Strand).',
      license: 'CC0-1.0',
    });
  }

  // 6. Bellwether Vale Animated Wildlife & Domestic Animals (curated primary variants per species).
  const animalDir = path.join(repoRoot, 'public/models/animals');
  if (fs.existsSync(animalDir)) {
    const animalFiles = fs.readdirSync(animalDir).filter((f) => f.endsWith('.glb')).sort();
    for (const file of animalFiles) {
      const repoPath = `public/models/animals/${file}`;
      if (!trackedSet.has(repoPath)) continue;
      if (/^(?:lion|tiger)-/.test(file)) continue; // skip legacy audit placeholder fixtures
      const stem = file.replace('.glb', '');
      const species = titleFromSlug(stem);
      const variantTag = stem.match(/-(\d{4})$/)?.[1] ?? '';
      addAsset({
        id: `vale-fauna-${stem.replace(/_/g, '-')}`,
        title: `${species}${variantTag ? ` #${variantTag}` : ''}`,
        category: 'hostiles-fauna',
        edition: '0.0.1146 · Bellwether Vale',
        repoPath,
        rigKind: 'embedded',
        description: `Rigged Bellwether Vale wildlife/companion fauna (${file}) with skeletal idle, locomotion, and alert clips.`,
      });
    }
  }

  // 7. Vale 3D Hex Kit (73 original low-poly hex-footprint models across buildings, nature, stations, tools, grotto).
  for (const model of valeKit.models ?? []) {
    const repoPath = `assets/models/vale-kit/${model.file}`;
    if (!trackedSet.has(repoPath)) continue;
    let category = 'props-tools';
    if (model.category === 'nature') category = 'trees-flora';
    else if (model.category === 'grotto') category = 'grotto';
    else if (model.category === 'village') {
      category = /cottage|house|barn|smithy|watchtower|bridge|pier|stall|well|arch|gate/i.test(model.id)
        ? 'buildings'
        : 'props-tools';
    }
    addAsset({
      id: `kit-${model.id}`,
      title: `${model.title} (Vale Kit)`,
      category,
      edition: 'Vale 3D Kit',
      repoPath,
      rigKind: 'static',
      targetHeight: Number(model.size?.[1]?.toFixed(3) ?? 1),
      authoredBounds: model.bounds
        ? {
            width: Number((model.bounds.max[0] - model.bounds.min[0]).toFixed(3)),
            height: Number((model.bounds.max[1] - model.bounds.min[1]).toFixed(3)),
            depth: Number((model.bounds.max[2] - model.bounds.min[2]).toFixed(3)),
            minY: Number(model.bounds.min[1].toFixed(3)),
          }
        : undefined,
      footprint: model.footprint ?? [],
      flags: {
        ...(model.category === 'tools' || model.tool ? { tool: true } : {}),
        ...(model.waterline ? { waterline: true } : {}),
        ...(model.hover ? { hover: true } : {}),
      },
      description: model.use ?? '',
      license: 'LicenseRef-Tervain-Original',
    });
  }

  // 8. Witness Roads 37 Procedural Blender Overworld & Under-Spring Grotto Models.
  for (const model of wrWorldModels.models ?? []) {
    const repoPath = `v0.0.1190/assets/models/${model.glb.path}`;
    if (!trackedSet.has(repoPath)) continue;
    let category = 'props-tools';
    if (model.category === 'buildings') category = 'buildings';
    else if (model.category === 'nature') category = 'trees-flora';
    else if (model.category === 'grotto') category = 'grotto';
    else if (model.category === 'characters') category = 'hostiles-fauna';
    addAsset({
      id: `wr-world-${model.id.replace(/_/g, '-')}`,
      title: titleFromSlug(model.id),
      category,
      edition: '0.0.1190 · Witness Roads',
      repoPath,
      authoredBounds: {
        width: model.bounds_m.width_x,
        height: model.bounds_m.height_z,
        depth: model.bounds_m.depth_y,
        minY: model.bounds_m.min_z || 0,
      },
      description: `${model.description} (${model.footprint} footprint).`,
      license: wrWorldModels.license,
    });
  }

  // 9. Bellwether Vale Meshopt Hero & Craft Trees/Foliage (`near` LOD0 primary + LOD1/LOD2 inspectable).
  for (const folder of ['public/models/flora/hero', 'public/models/flora/craft']) {
    const fullDir = path.join(repoRoot, folder);
    if (!fs.existsSync(fullDir)) continue;
    for (const file of fs.readdirSync(fullDir).filter((f) => f.endsWith('-near.glb')).sort()) {
      const repoPath = `${folder}/${file}`;
      if (!trackedSet.has(repoPath)) continue;
      const stem = file.replace(/-near\.glb$/, '');
      const tier = folder.endsWith('/hero') ? 'Hero Flora' : 'Craft Flora';
      addAsset({
        id: `vale-flora-${stem}`,
        title: `${titleFromSlug(stem)} (${tier} LOD0)`,
        category: 'trees-flora',
        edition: '0.0.1146 · Bellwether Vale',
        repoPath,
        rigKind: 'static',
        description: `Authored Tervain foliage mesh (${file}, EXT_meshopt_compression) with companion mid/far LOD meshes.`,
        license: 'LicenseRef-Tervain-Original',
      });
    }
  }

  // 10. Bellwether Vale Household Interior Furniture (28 pieces).
  for (const piece of furnitureManifest.pieces ?? []) {
    const repoPath = `public/models/craft/furniture/${piece.file}`;
    if (!trackedSet.has(repoPath)) continue;
    addAsset({
      id: `vale-furniture-${piece.id}`,
      title: `${titleFromSlug(piece.id)} (Interior Furniture)`,
      category: 'props-tools',
      edition: '0.0.1146 · Bellwether Vale',
      repoPath,
      rigKind: 'static',
      targetHeight: Number(piece.size?.[1]?.toFixed(3) ?? 1),
      authoredBounds: piece.size
        ? {
            width: piece.size[0],
            height: piece.size[1],
            depth: piece.size[2],
            minY: 0,
          }
        : undefined,
      description: `Bellwether Vale multi-floor household interior furniture piece (${piece.size.join(' × ')} m).`,
      license: 'LicenseRef-Tervain-Original',
    });
  }

  // Hand-socket attachable tools from the Vale Kit.
  const handTools = assets
    .filter((a) => a.flags?.tool)
    .map((a) => ({
      id: a.id,
      title: a.title.replace(/ \(Vale Kit\)$/, ''),
      repoPath: a.repoPath,
      targetHeight: a.targetHeight,
    }));

  // Vale sRGB lit/shade material palette.
  const palette = Object.entries(valeKit.materials ?? {}).map(([name, spec]) => ({
    name,
    lit: spec.lit,
    shade: spec.shade,
    use: spec.use,
  }));

  // 59 D&D-inspired HUD action, spell, skill, and condition icons.
  const iconDir = path.join(repoRoot, 'v0.0.1190/public/icons');
  const icons = fs.existsSync(iconDir)
    ? fs
        .readdirSync(iconDir)
        .filter((f) => f.endsWith('.png') && trackedSet.has(`v0.0.1190/public/icons/${f}`))
        .sort()
        .map((file) => {
          const id = file.replace(/\.png$/, '');
          const group = id.split('-')[0] || 'hud';
          return {
            id,
            title: titleFromSlug(id),
            group,
            repoPath: `v0.0.1190/public/icons/${file}`,
          };
        })
    : [];

  return {
    schema: 1,
    generatedBy: 'editor/tools/build-catalog.mjs',
    grid: valeKit.grid,
    counts: {
      assets: assets.length,
      animatedAssets: assets.filter((a) => a.clips.length > 0).length,
      residentMotionClips: (motionManifest.clips ?? []).length,
      handTools: handTools.length,
      paletteSwatches: palette.length,
      hudIcons: icons.length,
    },
    residentMotion: {
      repoPath: motionRepoPath,
      clips: (motionManifest.clips ?? []).map((clip) => ({
        name: clip.name,
        title: clip.title ?? titleFromSlug(clip.name.replace(/\./g, ' ')),
        duration: clip.duration,
        frames: clip.frames,
        group: clip.name.split('.')[0] || 'other',
      })),
    },
    handTools,
    palette,
    icons,
    assets,
  };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const catalog = buildEditorCatalog();
  const serialized = `${JSON.stringify(catalog, null, 2)}\n`;
  if (process.argv.includes('--check')) {
    if (!fs.existsSync(outFile) || fs.readFileSync(outFile, 'utf8') !== serialized) {
      console.error('editor/src/generated/catalog.json is out of date (run node editor/tools/build-catalog.mjs).');
      process.exit(1);
    }
    console.log(
      `editor catalog matches disk (${catalog.counts.assets} 3D assets, ${catalog.counts.animatedAssets} animated, ${catalog.counts.residentMotionClips} motion clips, ${catalog.counts.hudIcons} icons).`,
    );
  } else {
    fs.mkdirSync(path.dirname(outFile), { recursive: true });
    fs.writeFileSync(outFile, serialized, 'utf8');
    console.log(
      `Wrote editor/src/generated/catalog.json: ${catalog.counts.assets} 3D assets (${catalog.counts.animatedAssets} animated), ${catalog.counts.residentMotionClips} resident clips, ${catalog.counts.handTools} hand tools, ${catalog.counts.paletteSwatches} swatches, ${catalog.counts.hudIcons} HUD icons.`,
    );
  }
}
