import rawCatalog from './generated/catalog.json';
import { EditorStage } from './stage';
import { facePanel } from './facePanel';
import bellUrl from '../examples/Bell-Keeper.glb?url';
import type {
  AnimationReadout,
  CameraViewPreset,
  CatalogAsset,
  CatalogData,
  HexTile,
  HexTileType,
  LightPresetId,
  LoopModeId,
  MeasuredAssetStats,
  ShaderDiagnosticMode,
} from './types';
import { parseEditorUrlState, resolveRepoAssetUrl, serializeEditorUrlState } from './urls';

const catalog = rawCatalog as unknown as CatalogData;

const $ = <T extends HTMLElement = HTMLElement>(id: string): T => {
  const el = document.getElementById(id);
  if (!el) throw new Error(`Missing Studio DOM element #${id}`);
  return el as T;
};

let activeCategory = 'all';
let searchQuery = '';
let editionFilter = 'all';
let animatedOnly = false;
let toastTimer = 0;
let scrubbing = false;
let lastClipSignature = '';

const buildStamp = $('build-stamp');
buildStamp.textContent = `${__GAME_VERSION__} · ${__SOURCE_REVISION__}`;

function showToast(text: string, durationMs = 2600): void {
  const el = $('stage-toast');
  el.textContent = text;
  el.hidden = false;
  window.clearTimeout(toastTimer);
  toastTimer = window.setTimeout(() => {
    el.hidden = true;
  }, durationMs);
}

const stage = new EditorStage($('webgl-mount'), catalog, {
  onAssetLoaded: (asset, stats) => {
    syncHudAndInspector(asset, stats);
    facePanel(
      $('face-check'), stage.face, stats, stage.canBindResidentLibrary(),
      stage.getAnimationReadout().clipList.length,
    );
    syncUrlState();
  },
  onAnimationTick: (readout) => {
    syncTransportReadout(readout);
  },
  onFootprintChanged: (tiles) => {
    renderFootprintSummary(tiles);
    refreshExportJson();
  },
  onError: (msg) => {
    showToast(msg, 4500);
  },
});

// --- Populate Static Pickers (Hand Tools, Reference Assets, Palette & Icons Board) ---

function populateStaticControls(): void {
  const toolSelect = $<HTMLSelectElement>('select-hand-tool');
  for (const tool of catalog.handTools) {
    const opt = document.createElement('option');
    opt.value = tool.id;
    opt.textContent = `${tool.title}${tool.targetHeight ? ` (${tool.targetHeight}m)` : ''}`;
    toolSelect.appendChild(opt);
  }

  const refSelect = $<HTMLSelectElement>('select-reference-asset');
  for (const asset of catalog.assets) {
    const opt = document.createElement('option');
    opt.value = asset.id;
    opt.textContent = `${asset.title} · ${asset.edition.split('·').pop()?.trim() ?? asset.edition}`;
    refSelect.appendChild(opt);
  }

  // Category counts
  $('cnt-all').textContent = String(catalog.assets.length);
  for (const cat of ['heroes-cast', 'hostiles-fauna', 'trees-flora', 'buildings', 'props-tools', 'grotto']) {
    const count = catalog.assets.filter((a) => a.category === cat).length;
    $(`cnt-${cat}`).textContent = String(count);
  }
  $('cnt-palette-icons').textContent = String(catalog.palette.length + catalog.icons.length);

  // Build Palette & HUD Icons Board
  $('board-icon-count').textContent = String(catalog.icons.length);
  $('board-swatch-count').textContent = String(catalog.palette.length);

  const iconGrid = $('hud-icon-grid');
  let iconPx = 36;
  const renderIcons = () => {
    iconGrid.innerHTML = '';
    for (const icon of catalog.icons) {
      const card = document.createElement('div');
      card.className = 'hud-icon-card';
      const img = document.createElement('img');
      img.src = resolveRepoAssetUrl(icon.repoPath);
      img.alt = icon.title;
      img.width = iconPx;
      img.height = iconPx;
      img.loading = 'lazy';
      const cap = document.createElement('span');
      cap.textContent = icon.title;
      card.append(img, cap);
      iconGrid.appendChild(card);
    }
  };
  renderIcons();

  document.querySelectorAll<HTMLButtonElement>('[data-iconsize]').forEach((btn) => {
    btn.addEventListener('click', () => {
      iconPx = Number(btn.dataset.iconsize ?? 36);
      document.querySelectorAll<HTMLButtonElement>('[data-iconsize]').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      renderIcons();
    });
  });

  const swatchGrid = $('palette-swatch-grid');
  for (const sw of catalog.palette) {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'swatch-card';
    card.innerHTML = `
      <div class="swatch-band">
        <div style="background:${sw.lit}" title="Lit ${sw.lit}"></div>
        <div style="background:${sw.shade}" title="Shade ${sw.shade}"></div>
      </div>
      <div class="swatch-info">
        <strong>${sw.name}</strong>
        <code>${sw.lit} / ${sw.shade}</code>
        <span>${sw.use}</span>
      </div>
    `;
    card.addEventListener('click', () => {
      const snippet = `${sw.name}: lit ${sw.lit}, shade ${sw.shade}`;
      void navigator.clipboard?.writeText(snippet);
      showToast(`Copied ${snippet}`);
    });
    swatchGrid.appendChild(card);
  }
}

// --- Catalog Filtering & Rendering ---

function filteredAssets(): CatalogAsset[] {
  const q = searchQuery.trim().toLowerCase();
  return catalog.assets.filter((asset) => {
    if (activeCategory !== 'all' && activeCategory !== 'palette-icons' && asset.category !== activeCategory) {
      return false;
    }
    if (editionFilter !== 'all' && asset.edition !== editionFilter) {
      return false;
    }
    if (animatedOnly && asset.clips.length === 0) {
      return false;
    }
    if (!q) return true;
    return (
      asset.title.toLowerCase().includes(q) ||
      asset.id.toLowerCase().includes(q) ||
      asset.repoPath.toLowerCase().includes(q) ||
      asset.description.toLowerCase().includes(q) ||
      (asset.slotName?.toLowerCase().includes(q) ?? false) ||
      asset.clips.some((c) => c.toLowerCase().includes(q))
    );
  });
}

function renderCatalogList(): void {
  const list = $('asset-list');
  const matches = filteredAssets();
  const activeId = stage.getActiveAsset()?.id ?? '';

  const hasFilter =
    activeCategory !== 'all' || searchQuery.trim() !== '' || editionFilter !== 'all' || animatedOnly;
  $('btn-clear-filters').hidden = !hasFilter;
  $('catalog-summary').textContent = `${matches.length} of ${catalog.assets.length} 3D assets`;

  list.innerHTML = '';
  for (const asset of matches) {
    const li = document.createElement('li');
    li.className = 'asset-item';
    li.setAttribute('role', 'option');
    li.dataset.assetId = asset.id;
    li.setAttribute('aria-selected', String(asset.id === activeId));

    const shortEdition = asset.edition.includes('·')
      ? asset.edition.split('·')[1]!.trim()
      : asset.edition;
    const clipBadge =
      asset.clips.length > 0
        ? `<span class="tag-anim">${asset.clips.length} clip${asset.clips.length === 1 ? '' : 's'}</span>`
        : '';
    const hexBadge =
      asset.footprint && asset.footprint.length > 0
        ? `<span class="tag-hex">${asset.footprint.length} hex</span>`
        : '';

    li.innerHTML = `
      <div class="asset-item-head">
        <span class="asset-item-title">${escapeHtml(asset.title)}</span>
      </div>
      <div class="asset-item-meta">
        <span>${escapeHtml(shortEdition)}</span>
        <span>${asset.triangles.toLocaleString('en-US')} tris</span>
        ${asset.bones > 0 ? `<span>${asset.bones}b</span>` : ''}
        ${clipBadge}
        ${hexBadge}
      </div>
    `;
    li.addEventListener('click', () => {
      switchBoardView(false);
      if (asset.flags.localImport) {
        if (recentImport) void importLocalGlbBuffer(recentImport.name, recentImport.buffer).catch(reportImport);
        return;
      }
      void stage.loadCatalogAsset(asset);
    });
    list.appendChild(li);
  }
}

function switchBoardView(showBoard: boolean): void {
  $('palette-icons-board').hidden = !showBoard;
  $('viewport-wrap').hidden = showBoard;
  document.querySelector<HTMLElement>('.transport-bar')!.hidden = showBoard;
}

// --- Sync HUD, Inspector, Bone Tree & Export Snippet ---

function syncHudAndInspector(asset: CatalogAsset, stats: MeasuredAssetStats): void {
  // Highlight active item in catalog and scroll it into view smoothly if offscreen
  document.querySelectorAll<HTMLElement>('.asset-item').forEach((el) => {
    const isMatch = el.dataset.assetId === asset.id;
    el.setAttribute('aria-selected', String(isMatch));
    if (isMatch) {
      el.scrollIntoView({ block: 'nearest' });
    }
  });

  $('hud-title').textContent = asset.title;
  $('hud-edition').textContent = asset.edition;
  $('stat-tris').textContent = stats.triangles.toLocaleString('en-US');
  $('stat-verts').textContent = stats.vertices.toLocaleString('en-US');
  $('stat-meshes').textContent = String(stats.meshes);
  $('stat-mats').textContent = String(stats.materials);
  $('stat-bones').textContent = String(stats.bones);
  $('stat-dims').textContent = `${stats.width} × ${stats.height} × ${stats.depth} m`;

  const pivotBadge = $('stat-pivot-badge');
  const floating = stats.minY > 0.035 && !asset.flags.hover;
  const sunken = stats.minY < -0.45 && !asset.flags.waterline;
  pivotBadge.textContent = floating
    ? `Floats +${stats.minY.toFixed(3)} m above ground`
    : sunken
      ? `Sinks ${stats.minY.toFixed(3)} m below ground`
      : `Ground Y: ${stats.minY.toFixed(3)} m`;
  pivotBadge.className = floating || sunken ? 'pivot-warn' : 'pivot-ok';

  // Retarget banner for local or un-retargeted 24-joint models
  $('retarget-banner').hidden = !(stage.canBindResidentLibrary() && asset.rigKind !== 'resident-24');

  // Populate Clip & Crossfade dropdowns
  const readout = stage.getAnimationReadout();
  populateClipDropdowns(readout.clipList, readout.clipName);

  // Role Clip quick buttons
  const roleWrap = $('role-clip-pills');
  roleWrap.innerHTML = '';
  const roleEntries = Object.entries(asset.roleClips ?? {});
  if (roleEntries.length > 0) {
    for (const [role, clipName] of roleEntries) {
      if (!readout.clipList.includes(clipName)) continue;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-pill';
      btn.textContent = `${role}: ${clipName}`;
      btn.addEventListener('click', () => {
        void stage.crossfadeToClip(clipName, 0.2);
      });
      roleWrap.appendChild(btn);
    }
  } else if (readout.clipList.length > 0) {
    for (const clipName of readout.clipList.slice(0, 8)) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'tool-pill';
      btn.textContent = clipName;
      btn.addEventListener('click', () => {
        void stage.crossfadeToClip(clipName, 0.2);
      });
      roleWrap.appendChild(btn);
    }
  } else {
    roleWrap.innerHTML = '<span class="muted">Static asset (0 animation clips).</span>';
  }

  // Bone hierarchy tree
  renderBoneHierarchy();

  // Transform fields
  const tf = stage.getTransformOverrides();
  $<HTMLInputElement>('input-target-height').value =
    tf.targetHeight !== null ? String(tf.targetHeight) : '';
  $<HTMLInputElement>('input-scale-mult').value = String(tf.scaleMultiplier);
  $<HTMLInputElement>('input-yaw-deg').value = String(tf.yawDeg);
  $<HTMLInputElement>('input-off-x').value = String(tf.offset[0]);
  $<HTMLInputElement>('input-off-y').value = String(tf.offset[1]);
  $<HTMLInputElement>('input-off-z').value = String(tf.offset[2]);
  $<HTMLInputElement>('input-slot-key').value =
    asset.slotName ?? asset.id.replace(/^(?:wr-world-|wr-|kit-|vale-npc-|vale-flora-|vale-furniture-|vale-fauna-|strand-)/, '');

  // Hex footprint summary
  renderFootprintSummary(stage.getFootprint());

  // Metadata DL
  const dl = $('asset-meta-dl');
  const kb = (asset.bytes / 1024).toFixed(1);
  dl.innerHTML = `
    <dt>ID</dt><dd>${escapeHtml(asset.id)}</dd>
    <dt>Source</dt><dd>${escapeHtml(asset.repoPath)}</dd>
    <dt>Rig Mode</dt><dd>${escapeHtml(asset.rigKind)} (${stats.bones} bones)</dd>
    <dt>Natural Height</dt><dd>${stats.naturalHeight} m (scale ×${stats.appliedScale})</dd>
    <dt>File Size</dt><dd>${kb} KB${asset.flags.meshopt ? ' · meshopt' : ''}</dd>
    <dt>Vertex Colors</dt><dd>${stats.hasVertexColors ? 'Present (COLOR_0)' : 'None'}</dd>
    <dt>Textures</dt><dd>${stats.textures}${stats.maxTextureSize ? ` (max ${stats.maxTextureSize}px)` : ''}</dd>
    <dt>License</dt><dd>${escapeHtml(asset.license)}</dd>
    <dt>Notes</dt><dd>${escapeHtml(asset.description || '—')}</dd>
  `;

  refreshExportJson();
}

function populateClipDropdowns(clips: string[], activeClip: string): void {
  const sig = `${clips.join('|')}::${activeClip}`;
  lastClipSignature = sig;
  const clipSelect = $<HTMLSelectElement>('select-clip');
  const fadeSelect = $<HTMLSelectElement>('select-crossfade-clip');
  clipSelect.innerHTML = '';
  fadeSelect.innerHTML = '';

  if (clips.length === 0) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = 'Static mesh (no clips)';
    clipSelect.appendChild(opt);
    clipSelect.disabled = true;
    fadeSelect.disabled = true;
    return;
  }

  clipSelect.disabled = false;
  fadeSelect.disabled = false;
  const titleByClip = new Map(catalog.residentMotion.clips.map((c) => [c.name, c.title]));

  for (const name of clips) {
    const label = titleByClip.has(name) ? `${name} — ${titleByClip.get(name)}` : name;
    const opt1 = document.createElement('option');
    opt1.value = name;
    opt1.textContent = label;
    opt1.selected = name === activeClip;
    clipSelect.appendChild(opt1);

    const opt2 = document.createElement('option');
    opt2.value = name;
    opt2.textContent = label;
    fadeSelect.appendChild(opt2);
  }
  const altIdx = clips.findIndex((c) => c !== activeClip);
  if (altIdx >= 0) fadeSelect.selectedIndex = altIdx;
}

function renderBoneHierarchy(): void {
  const bones = stage.getBoneList();
  const q = $<HTMLInputElement>('bone-search').value.trim().toLowerCase();
  $('bone-count-label').textContent = String(bones.length);
  const tree = $('bone-tree');
  tree.innerHTML = '';
  $('bone-pose-sliders').hidden = true;

  if (bones.length === 0) {
    const empty = document.createElement('li');
    empty.textContent = 'No skeleton joints on this asset.';
    tree.appendChild(empty);
    return;
  }

  for (const bone of bones) {
    if (q && !bone.name.toLowerCase().includes(q)) continue;
    const li = document.createElement('li');
    const indent = '· '.repeat(Math.min(bone.depth, 7));
    li.textContent = `${indent}${bone.name}`;
    li.dataset.boneIndex = String(bone.index);
    li.addEventListener('click', () => {
      tree.querySelectorAll('li').forEach((n) => n.setAttribute('aria-selected', String(n === li)));
      const info = stage.selectBone(bone.index);
      if (info) {
        $('bone-pose-sliders').hidden = false;
        $('selected-bone-name').textContent = info.name;
        $('selected-bone-pos').textContent = `(${info.worldPos.join(', ')} m)`;
        resetBonePoseSlidersUi();
      }
    });
    tree.appendChild(li);
  }
}

function resetBonePoseSlidersUi(): void {
  for (const axis of ['pitch', 'yaw', 'roll'] as const) {
    $<HTMLInputElement>(`bone-${axis}`).value = '0';
    $(`bone-${axis}-val`).textContent = '0°';
  }
}

function renderFootprintSummary(tiles: HexTile[]): void {
  const counts = { hitbox: 0, walkable: 0, perimeter: 0 };
  for (const t of tiles) counts[t.type]++;
  $('hex-tile-summary').textContent =
    tiles.length === 0
      ? '0 axial hex tiles'
      : `${tiles.length} tiles — hitbox: ${counts.hitbox}, walkable: ${counts.walkable}, perimeter: ${counts.perimeter}`;
}

function refreshExportJson(): void {
  const customKey = $<HTMLInputElement>('input-slot-key').value;
  $('export-json-pre').textContent = stage.buildSlotExportJson(customKey);
}

function syncTransportReadout(r: AnimationReadout): void {
  const sig = `${r.clipList.join('|')}::${r.clipName}`;
  if (sig !== lastClipSignature) {
    populateClipDropdowns(r.clipList, r.clipName);
  }
  $('btn-play-pause').textContent = r.playing ? 'Pause' : 'Play';
  $('readout-frame').textContent = `f ${r.frame} / ${r.totalFrames}`;
  $('readout-time').textContent = `${r.time.toFixed(2)}s / ${r.duration.toFixed(2)}s`;
  $('readout-pace').textContent =
    r.impliedPaceMps > 0.02 ? `stride ${r.impliedPaceMps.toFixed(2)} m/s` : `${r.fps} fps`;

  if (!scrubbing) {
    $<HTMLInputElement>('slider-timeline').value = r.duration > 0 ? String(r.phase) : '0';
  }
}

let urlTimer = 0;
function syncUrlState(): string | undefined {
  window.clearTimeout(urlTimer);
  const asset = stage.getActiveAsset();
  if (!asset || (asset.flags.localImport && asset.id !== 'studio-bell-keeper')) return;
  const readout = stage.getAnimationReadout();
  const nextHref = serializeEditorUrlState(
    {
      asset: asset.id,
      clip: readout.clipName || undefined,
      env: $<HTMLSelectElement>('select-env').value as LightPresetId,
      shader: $<HTMLSelectElement>('select-shader').value as ShaderDiagnosticMode,
      speed: readout.speed,
      hex: $('btn-hex').getAttribute('aria-pressed') === 'true',
      human: $('btn-human').getAttribute('aria-pressed') === 'true',
      bounds: $('btn-bounds').getAttribute('aria-pressed') === 'true',
      skel: $('btn-skeleton').getAttribute('aria-pressed') === 'true',
      ref: stage.getReferenceAssetId() || undefined,
      tool: $<HTMLSelectElement>('select-hand-tool').value || undefined,
    },
    window.location.href,
  );
  // WebKit limits history writes during fast model switches or a slider drag.
  // Coalesce those writes. A deliberate Share still gets the current selection.
  if (nextHref !== window.location.href) {
    urlTimer = window.setTimeout(() => window.history.replaceState(null, '', nextHref), 180);
  }
  return nextHref;
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

// --- Wire Interactive Controls & Keyboard Shortcuts ---

function bindEvents(): void {
  // Topbar overlay toggles
  const bindToggle = (id: string, apply: (on: boolean) => void) => {
    const btn = $(id);
    btn.addEventListener('click', () => {
      const next = btn.getAttribute('aria-pressed') !== 'true';
      btn.setAttribute('aria-pressed', String(next));
      apply(next);
      syncUrlState();
    });
  };
  bindToggle('btn-human', (on) => stage.setHumanScaleVisible(on));
  bindToggle('btn-hex', (on) => stage.setHexGridVisible(on));
  bindToggle('btn-bounds', (on) => stage.setBoundsVisible(on));
  bindToggle('btn-skeleton', (on) => stage.setSkeletonVisible(on));
  bindToggle('btn-turntable', (on) => stage.setTurntableEnabled(on));
  bindToggle('btn-torch', (on) => stage.setTorchEnabled(on));

  $<HTMLSelectElement>('select-env').addEventListener('change', (ev) => {
    stage.applyLightPreset((ev.target as HTMLSelectElement).value as LightPresetId);
    syncUrlState();
  });

  $<HTMLSelectElement>('select-shader').addEventListener('change', (ev) => {
    stage.applyShaderMode((ev.target as HTMLSelectElement).value as ShaderDiagnosticMode);
    syncUrlState();
  });

  // Camera framing presets
  document.querySelectorAll<HTMLButtonElement>('[data-cam]').forEach((btn) => {
    btn.addEventListener('click', () => {
      stage.frameCameraToAsset((btn.dataset.cam ?? 'iso') as CameraViewPreset);
    });
  });

  // Screenshot & Share URL
  $('btn-screenshot').addEventListener('click', () => {
    const dataUrl = stage.captureScreenshotDataUrl();
    const a = document.createElement('a');
    const slug = stage.getActiveAsset()?.id ?? 'tervain-asset';
    a.href = dataUrl;
    a.download = `${slug}.png`;
    a.click();
    showToast(`Captured ${slug}.png`);
  });

  // A local path is neither shareable nor safe to copy to someone else.
  if (window.location.protocol === 'file:') $('btn-share').remove();
  else {
    $('btn-share').addEventListener('click', async () => {
      const url = syncUrlState();
      if (!url) return showToast('Local imports stay on this device.');
      try {
        await navigator.clipboard.writeText(url);
        showToast('Copied Studio URL to clipboard');
      } catch {
        showToast('Copy the Studio link from the address bar.');
      }
    });
  }

  $('btn-bell-keeper').addEventListener('click', () => void openBellKeeper().catch(reportImport));

  // Local GLB File Input & Drag-and-Drop
  const fileInput = $<HTMLInputElement>('file-glb-input');
  $('btn-import-glb').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', async () => {
    const file = fileInput.files?.[0];
    if (!file) return;
    await handleLocalFileImport(file).catch(reportImport);
    fileInput.value = '';
  });

  let dragDepth = 0;
  window.addEventListener('dragenter', (ev) => {
    if (ev.dataTransfer?.types.includes('Files')) {
      ev.preventDefault();
      dragDepth++;
      $('dropzone-overlay').hidden = false;
    }
  });
  window.addEventListener('dragover', (ev) => {
    if (ev.dataTransfer?.types.includes('Files')) ev.preventDefault();
  });
  window.addEventListener('dragleave', () => {
    dragDepth = Math.max(0, dragDepth - 1);
    if (dragDepth === 0) $('dropzone-overlay').hidden = true;
  });
  window.addEventListener('drop', async (ev) => {
    ev.preventDefault();
    dragDepth = 0;
    $('dropzone-overlay').hidden = true;
    const file = ev.dataTransfer?.files?.[0];
    if (file) await handleLocalFileImport(file).catch(reportImport);
  });

  // Catalog filters & category tabs
  $<HTMLInputElement>('catalog-search').addEventListener('input', (ev) => {
    searchQuery = (ev.target as HTMLInputElement).value;
    renderCatalogList();
  });
  $<HTMLSelectElement>('filter-edition').addEventListener('change', (ev) => {
    editionFilter = (ev.target as HTMLSelectElement).value;
    renderCatalogList();
  });
  $<HTMLInputElement>('filter-animated').addEventListener('change', (ev) => {
    animatedOnly = (ev.target as HTMLInputElement).checked;
    renderCatalogList();
  });
  $('btn-clear-filters').addEventListener('click', () => {
    activeCategory = 'all';
    searchQuery = '';
    editionFilter = 'all';
    animatedOnly = false;
    $<HTMLInputElement>('catalog-search').value = '';
    $<HTMLSelectElement>('filter-edition').value = 'all';
    $<HTMLInputElement>('filter-animated').checked = false;
    document.querySelectorAll<HTMLButtonElement>('#category-tabs button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cat === 'all'));
    });
    switchBoardView(false);
    renderCatalogList();
  });

  document.querySelectorAll<HTMLButtonElement>('#category-tabs button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeCategory = btn.dataset.cat ?? 'all';
      document.querySelectorAll<HTMLButtonElement>('#category-tabs button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      if (activeCategory === 'palette-icons') {
        switchBoardView(true);
      } else {
        switchBoardView(false);
        renderCatalogList();
      }
    });
  });

  $('btn-close-board').addEventListener('click', () => {
    activeCategory = 'all';
    document.querySelectorAll<HTMLButtonElement>('#category-tabs button').forEach((b) => {
      b.setAttribute('aria-pressed', String(b.dataset.cat === 'all'));
    });
    switchBoardView(false);
    renderCatalogList();
  });

  // Transport controls
  $<HTMLSelectElement>('select-clip').addEventListener('change', async (ev) => {
    const clip = (ev.target as HTMLSelectElement).value;
    if (clip) {
      await stage.selectClip(clip);
      syncUrlState();
    }
  });
  $('btn-play-pause').addEventListener('click', () => {
    stage.togglePlaying();
  });
  $('btn-step-back').addEventListener('click', () => stage.stepFrames(-1));
  $('btn-step-fwd').addEventListener('click', () => stage.stepFrames(1));
  $('btn-reset-time').addEventListener('click', () => stage.seekTime(0));

  const timeline = $<HTMLInputElement>('slider-timeline');
  timeline.addEventListener('pointerdown', () => {
    scrubbing = true;
  });
  window.addEventListener('pointerup', () => {
    scrubbing = false;
  });
  timeline.addEventListener('input', () => {
    const r = stage.getAnimationReadout();
    if (r.duration > 0) {
      stage.seekTime(Number(timeline.value) * r.duration);
    }
  });

  $<HTMLSelectElement>('select-speed').addEventListener('change', (ev) => {
    stage.setPlaybackSpeed(Number((ev.target as HTMLSelectElement).value));
    syncUrlState();
  });
  $<HTMLSelectElement>('select-loop').addEventListener('change', (ev) => {
    stage.setLoopMode((ev.target as HTMLSelectElement).value as LoopModeId);
  });
  $<HTMLInputElement>('chk-inplace').addEventListener('change', (ev) => {
    void stage.setInPlace((ev.target as HTMLInputElement).checked);
  });

  const treadmillSlider = $<HTMLInputElement>('slider-treadmill');
  const updateTreadmillUi = (val: number) => {
    treadmillSlider.value = String(val);
    $('readout-treadmill').textContent = `${val.toFixed(2)} m/s`;
    stage.setTreadmillSpeed(val);
  };
  treadmillSlider.addEventListener('input', () => updateTreadmillUi(Number(treadmillSlider.value)));
  $('btn-match-pace').addEventListener('click', () => {
    const matched = stage.matchTreadmillToClipPace();
    updateTreadmillUi(matched);
    stage.setPlaying(true);
    showToast(`Floor treadmill matched to ${matched.toFixed(2)} m/s`);
  });
  $('btn-zero-treadmill').addEventListener('click', () => updateTreadmillUi(0));

  const sunSlider = $<HTMLInputElement>('slider-sun');
  sunSlider.addEventListener('input', () => {
    const deg = Number(sunSlider.value);
    $('readout-sun').textContent = `${deg}°`;
    stage.setSunAzimuth(deg);
  });

  // Inspector tabs
  document.querySelectorAll<HTMLButtonElement>('[data-itab]').forEach((tabBtn) => {
    tabBtn.addEventListener('click', () => {
      const target = tabBtn.dataset.itab!;
      document.querySelectorAll<HTMLButtonElement>('[data-itab]').forEach((b) => {
        b.setAttribute('aria-selected', String(b === tabBtn));
      });
      for (const paneId of ['motion', 'scale', 'export']) {
        $(`itab-${paneId}`).hidden = paneId !== target;
      }
    });
  });

  // Crossfade & 42-clip retarget bind
  $('btn-trigger-crossfade').addEventListener('click', () => {
    const target = $<HTMLSelectElement>('select-crossfade-clip').value;
    const sec = Number($<HTMLInputElement>('input-crossfade-sec').value) || 0.22;
    if (target) {
      void stage.crossfadeToClip(target, sec);
      showToast(`Crossfading → ${target} (${sec.toFixed(2)}s)`);
    }
  });

  $('btn-bind-resident-lib').addEventListener('click', async () => {
    const clips = await stage.bindResidentMotionToCurrentAsset('walk.quick');
    populateClipDropdowns(clips, 'walk.quick');
    $('retarget-banner').hidden = true;
    showToast(`Bound ${clips.length} Tervain resident motion clips!`);
  });

  // Hand tool attachment
  const refreshHandTool = async () => {
    const toolId = $<HTMLSelectElement>('select-hand-tool').value;
    const side = $<HTMLSelectElement>('select-hand-side').value as 'right' | 'left';
    if (!toolId) {
      await stage.attachHandTool('', side);
      $('hand-socket-status').textContent = 'Detached hand prop.';
      syncUrlState();
      return;
    }
    const boneName = await stage.attachHandTool(toolId, side);
    $('hand-socket-status').textContent = boneName
      ? `Attached to bone "${boneName}" at metre scale.`
      : 'No compatible hand bone found on active model.';
    syncUrlState();
  };
  $<HTMLSelectElement>('select-hand-tool').addEventListener('change', () => void refreshHandTool());
  $<HTMLSelectElement>('select-hand-side').addEventListener('change', () => void refreshHandTool());

  const syncToolAngles = () => {
    stage.setAttachedToolAngles(
      Number($<HTMLInputElement>('slider-tool-pitch').value),
      Number($<HTMLInputElement>('slider-tool-yaw').value),
    );
  };
  $<HTMLInputElement>('slider-tool-pitch').addEventListener('input', syncToolAngles);
  $<HTMLInputElement>('slider-tool-yaw').addEventListener('input', syncToolAngles);

  // Bone hierarchy & pose sliders
  $<HTMLInputElement>('bone-search').addEventListener('input', () => renderBoneHierarchy());
  const syncBonePose = () => {
    const p = Number($<HTMLInputElement>('bone-pitch').value);
    const y = Number($<HTMLInputElement>('bone-yaw').value);
    const r = Number($<HTMLInputElement>('bone-roll').value);
    $('bone-pitch-val').textContent = `${p}°`;
    $('bone-yaw-val').textContent = `${y}°`;
    $('bone-roll-val').textContent = `${r}°`;
    stage.setSelectedBonePoseOffset(p, y, r);
  };
  for (const axis of ['pitch', 'yaw', 'roll']) {
    $<HTMLInputElement>(`bone-${axis}`).addEventListener('input', syncBonePose);
  }
  $('btn-reset-bone').addEventListener('click', () => {
    stage.resetSelectedBonePose();
    resetBonePoseSlidersUi();
  });

  // Scale, Reference Asset & Hex Painter
  const applyTransformInputs = () => {
    const rawH = $<HTMLInputElement>('input-target-height').value.trim();
    const targetHeight = rawH === '' ? null : Math.max(0.05, Number(rawH));
    const scaleMultiplier = Math.max(0.05, Number($<HTMLInputElement>('input-scale-mult').value) || 1);
    const yawDeg = Number($<HTMLInputElement>('input-yaw-deg').value) || 0;
    const offset: [number, number, number] = [
      Number($<HTMLInputElement>('input-off-x').value) || 0,
      Number($<HTMLInputElement>('input-off-y').value) || 0,
      Number($<HTMLInputElement>('input-off-z').value) || 0,
    ];
    const stats = stage.setTransformOverrides({ targetHeight, scaleMultiplier, yawDeg, offset });
    const asset = stage.getActiveAsset();
    if (asset && stats) {
      $('stat-dims').textContent = `${stats.width} × ${stats.height} × ${stats.depth} m`;
      refreshExportJson();
    }
  };
  for (const id of [
    'input-target-height',
    'input-scale-mult',
    'input-yaw-deg',
    'input-off-x',
    'input-off-y',
    'input-off-z',
  ]) {
    $<HTMLInputElement>(id).addEventListener('input', applyTransformInputs);
  }
  $<HTMLInputElement>('input-slot-key').addEventListener('input', () => refreshExportJson());

  $('btn-ground-snap').addEventListener('click', () => {
    const stats = stage.getMeasuredStats();
    if (!stats) return;
    const tf = stage.getTransformOverrides();
    const nextY = Number((tf.offset[1] - stats.minY).toFixed(3));
    $<HTMLInputElement>('input-off-y').value = String(nextY);
    applyTransformInputs();
    showToast(`Snapped base to Y = 0.000 m (offset Y ${nextY} m)`);
  });

  $<HTMLSelectElement>('select-reference-asset').addEventListener('change', async (ev) => {
    await stage.setReferenceAsset((ev.target as HTMLSelectElement).value);
    syncUrlState();
  });

  let activeBrush: HexTileType | 'erase' = 'hitbox';
  $<HTMLInputElement>('chk-paint-hex').addEventListener('change', (ev) => {
    const on = (ev.target as HTMLInputElement).checked;
    stage.setHexPaintMode(on, activeBrush);
    if (on) {
      stage.setHexGridVisible(true);
      $('btn-hex').setAttribute('aria-pressed', 'true');
      showToast('Click ground hex tiles in the viewport to paint occupancy');
    }
  });
  document.querySelectorAll<HTMLButtonElement>('#hex-brush-group button').forEach((btn) => {
    btn.addEventListener('click', () => {
      activeBrush = (btn.dataset.brush ?? 'hitbox') as HexTileType | 'erase';
      document.querySelectorAll<HTMLButtonElement>('#hex-brush-group button').forEach((b) => {
        b.setAttribute('aria-pressed', String(b === btn));
      });
      stage.setHexPaintMode($<HTMLInputElement>('chk-paint-hex').checked, activeBrush);
    });
  });
  $('btn-reset-hex').addEventListener('click', () => {
    renderFootprintSummary(stage.resetFootprintToCatalog());
    refreshExportJson();
  });
  $('btn-clear-hex').addEventListener('click', () => {
    renderFootprintSummary(stage.clearFootprint());
    refreshExportJson();
  });

  // Export Copy / Save
  $('btn-copy-json').addEventListener('click', () => {
    const json = $('export-json-pre').textContent ?? '{}';
    void navigator.clipboard?.writeText(json);
    showToast('Copied models.json slot configuration');
  });
  $('btn-download-json').addEventListener('click', () => {
    const json = $('export-json-pre').textContent ?? '{}';
    const blob = new Blob([`${json}\n`], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${$<HTMLInputElement>('input-slot-key').value || 'slot'}.json`;
    a.click();
    URL.revokeObjectURL(url);
  });

  // Global Keyboard Shortcuts (ignored while typing in inputs/selects)
  window.addEventListener('keydown', (ev) => {
    const tag = (ev.target as HTMLElement | null)?.tagName;
    if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
      if (ev.key === 'Escape') (ev.target as HTMLElement).blur();
      return;
    }
    if (ev.code === 'Space') {
      ev.preventDefault();
      stage.togglePlaying();
    } else if (ev.key === ',') {
      ev.preventDefault();
      stage.stepFrames(-1);
    } else if (ev.key === '.') {
      ev.preventDefault();
      stage.stepFrames(1);
    } else if (ev.key === '0') {
      ev.preventDefault();
      stage.seekTime(0);
    } else if (ev.key === 'f' || ev.key === 'F') {
      stage.frameCameraToAsset('iso');
    } else if (ev.key === 'h' || ev.key === 'H') {
      $('btn-human').click();
    } else if (ev.key === 'g' || ev.key === 'G') {
      $('btn-hex').click();
    } else if (ev.key === 'b' || ev.key === 'B') {
      $('btn-bounds').click();
    } else if (ev.key === 'k' || ev.key === 'K') {
      $('btn-skeleton').click();
    } else if (ev.key === 't' || ev.key === 'T') {
      $('btn-turntable').click();
    } else if (ev.key === 'l' || ev.key === 'L') {
      $('btn-torch').click();
    } else if (ev.key === 'x' || ev.key === 'X') {
      $('btn-trigger-crossfade').click();
    } else if (ev.key === '/') {
      ev.preventDefault();
      $<HTMLInputElement>('catalog-search').focus();
    }
  });
}

// Keep only the latest import available for comparison. Local files have no
// catalogue URL and must never be requested from a remote asset server.
let recentImport: { name: string; buffer: ArrayBuffer } | null = null;
function reportImport(err: unknown): void {
  showToast(err instanceof Error ? err.message : 'Unable to open this model.', 4500);
}
async function handleLocalFileImport(file: File): Promise<{ asset: CatalogAsset; stats: MeasuredAssetStats }> {
  const buffer = await file.arrayBuffer();
  const imported = await importLocalGlbBuffer(file.name, buffer);
  showToast(`Imported ${file.name} (${imported.stats.triangles.toLocaleString('en-US')} tris)`);
  return imported;
}

async function importLocalGlbBuffer(
  fileName: string,
  buffer: ArrayBuffer,
): Promise<{ asset: CatalogAsset; stats: MeasuredAssetStats }> {
  switchBoardView(false);
  const result = await stage.loadLocalGlbBuffer(fileName, buffer);
  recentImport = { name: fileName, buffer };
  const existingIdx = catalog.assets.findIndex((a) => a.flags.localImport);
  if (existingIdx >= 0) catalog.assets[existingIdx] = result.asset;
  else catalog.assets.unshift(result.asset);
  $('cnt-all').textContent = String(catalog.assets.length);
  renderCatalogList();
  return result;
}

// --- Boot Studio & Expose Window Diagnostics Bridge ---

// A built-in performance can be linked without ever uploading a local file.
async function openBellKeeper(): Promise<void> {
  const button = $<HTMLButtonElement>('btn-bell-keeper');
  button.disabled = true;
  try {
    const response = await fetch(bellUrl);
    if (!response.ok) throw Error('Unable to load the Bell Keeper example.');
    switchBoardView(false);
    await stage.loadLocalGlbBuffer('Bell-Keeper.glb', await response.arrayBuffer(), true);
    stage.frameCameraToAsset('front');
  } finally {
    button.disabled = false;
  }
}

async function boot(): Promise<void> {
  populateStaticControls();
  bindEvents();

  const urlState = parseEditorUrlState(window.location.search);
  if (urlState.env) {
    $<HTMLSelectElement>('select-env').value = urlState.env;
    stage.applyLightPreset(urlState.env);
  }
  if (urlState.shader) {
    $<HTMLSelectElement>('select-shader').value = urlState.shader;
    stage.applyShaderMode(urlState.shader);
  }
  if (urlState.speed !== undefined) {
    stage.setPlaybackSpeed(urlState.speed);
    $<HTMLSelectElement>('select-speed').value = String(urlState.speed);
  }
  if (urlState.hex !== undefined) {
    $('btn-hex').setAttribute('aria-pressed', String(urlState.hex));
    stage.setHexGridVisible(urlState.hex);
  }
  if (urlState.human !== undefined) {
    $('btn-human').setAttribute('aria-pressed', String(urlState.human));
    stage.setHumanScaleVisible(urlState.human);
  }
  if (urlState.bounds !== undefined) {
    $('btn-bounds').setAttribute('aria-pressed', String(urlState.bounds));
    stage.setBoundsVisible(urlState.bounds);
  }
  if (urlState.skel !== undefined) {
    $('btn-skeleton').setAttribute('aria-pressed', String(urlState.skel));
    stage.setSkeletonVisible(urlState.skel);
  }

  renderCatalogList();
  stage.start();

  const initialAsset =
    (urlState.asset ? catalog.assets.find((a) => a.id === urlState.asset) : undefined) ??
    catalog.assets.find((a) => a.id === 'wr-tervain-hero-warden') ??
    catalog.assets[0]!;

  if (urlState.asset === 'studio-bell-keeper') await openBellKeeper();
  else await stage.loadCatalogAsset(initialAsset, urlState.clip);

  if (urlState.ref) {
    $<HTMLSelectElement>('select-reference-asset').value = urlState.ref;
    await stage.setReferenceAsset(urlState.ref);
  }
  if (urlState.tool) {
    $<HTMLSelectElement>('select-hand-tool').value = urlState.tool;
    await stage.attachHandTool(urlState.tool, 'right');
  }

  (window as unknown as Record<string, unknown>).__tervainEditor = {
    ready: true,
    version: { version: __GAME_VERSION__, revision: __SOURCE_REVISION__ },
    catalog,
    stage,
    selectAsset: async (id: string, clip?: string) => {
      const found = catalog.assets.find((a) => a.id === id);
      if (!found) throw new Error(`Unknown catalog asset: ${id}`);
      switchBoardView(false);
      if (found.flags.localImport && recentImport) {
        return (await importLocalGlbBuffer(recentImport.name, recentImport.buffer)).stats;
      }
      return stage.loadCatalogAsset(found, clip);
    },
    attachTool: async (toolId: string, side: 'right' | 'left' = 'right') => {
      $<HTMLSelectElement>('select-hand-tool').value = toolId;
      $<HTMLSelectElement>('select-hand-side').value = side;
      const bone = await stage.attachHandTool(toolId, side);
      $('hand-socket-status').textContent = bone
        ? `Attached to bone "${bone}" at metre scale.`
        : 'Detached hand prop.';
      return bone;
    },
    importLocalGlb: async (name: string, bytes: number[] | ArrayBuffer) => {
      const buffer = bytes instanceof ArrayBuffer ? bytes : new Uint8Array(bytes).buffer;
      return importLocalGlbBuffer(name, buffer);
    },
    state: () => {
      const anim = stage.getAnimationReadout();
      const stats = stage.getMeasuredStats();
      return {
        activeAssetId: stage.getActiveAsset()?.id ?? null,
        clipName: anim.clipName,
        clipCount: anim.clipList.length,
        playing: anim.playing,
        time: anim.time,
        frame: anim.frame,
        totalFrames: anim.totalFrames,
        treadmillMps: anim.treadmillMps,
        renderedFrames: stage.getRenderedFrames(),
        drawCalls: stage.renderer.info.render.calls,
        triangles: stats?.triangles ?? 0,
        bones: stats?.bones ?? 0,
        footprintCount: stage.getFootprint().length,
        lightPreset: $<HTMLSelectElement>('select-env').value,
        shaderMode: $<HTMLSelectElement>('select-shader').value,
        exportJson: stage.buildSlotExportJson(),
      };
    },
  };
}

void boot();
