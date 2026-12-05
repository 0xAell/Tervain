const byId = (id) => document.getElementById(id);

export function targetKey(hit) {
  if (hit?.site !== undefined) return 'site:' + hit.site;
  if (hit?.nodeId !== undefined) return 'node:' + hit.nodeId;
  if (hit?.placementId !== undefined) return 'placement:' + hit.placementId;
  if (hit?.guard) return 'guard';
  return null;
}

export function projectMaterials(structure, inventory) {
  return structure.cost.map(({ id, name, count }) => {
    const delivered = structure.delivered.find((item) => item.id === id)?.count ?? 0;
    const available = inventory.find((item) => item.id === id)?.count ?? 0;
    return { name, total: count, delivered, missing: Math.max(0, count - delivered), available };
  });
}

export function describeTarget(hit, state, world, siteName, activity = () => '') {
  if (!targetKey(hit)) return null;
  if (hit.guard) {
    if (!state.built || state.guardHealth <= 0) return null;
    const close = Math.hypot(state.x - state.guardX, state.z - state.guardZ) < 2.1;
    return {
      name: 'Barrow sentinel',
      detail: 'Still obeying the old flood order. No cart crosses until the bell.',
      action: close ? 'Strike' : 'Approach',
      meter: [state.guardHealth, 9],
    };
  }
  if (hit.nodeId !== undefined) {
    const node = world.nodes.find(({ id }) => id === hit.nodeId);
    if (!node) return null;
    const needsPickaxe = node.slot === 'copper' && !world.inventory.some(({ id, count }) =>
      id === 'pickaxe' && count > 0);
    return {
      name: node.name,
      detail: !node.remaining ? 'Regrowing' : needsPickaxe ? 'Requires a stone pickaxe'
        : node.remaining + ' of ' + node.capacity + ' remaining',
      action: ({ pine: 'Chop', copper: 'Mine', stone: 'Gather stone', rush: 'Cut rushes' })[node.slot] ?? 'Gather',
      disabled: !node.remaining || needsPickaxe,
      meter: [node.remaining, node.capacity],
    };
  }
  if (hit.placementId !== undefined) {
    const structure = world.placements.find(({ id }) => id === hit.placementId);
    if (!structure) return null;
    if (structure.project) {
      const materials = projectMaterials(structure, world.inventory);
      const missing = materials.filter((material) => material.missing > 0);
      const ready = missing.length === 0;
      return {
        name: structure.name + ' plan',
        project: true,
        detail: ready ? 'Ready to build' : 'Needs ' + missing.map((item) => item.missing + ' ' + item.name).join(' · '),
        action: ready ? 'Build' : 'Add materials',
        disabled: !ready && !missing.some((item) => item.available > 0),
        meter: [
          materials.reduce((sum, item) => sum + item.delivered, 0),
          materials.reduce((sum, item) => sum + item.total, 0),
        ],
        meterLabel: 'Materials delivered',
      };
    }
    const count = structure.stored.reduce((total, item) => total + item.count, 0);
    return {
      name: structure.name,
      detail: structure.slot === 'crate' ? (count ? count + (count === 1 ? ' item stored' : ' items stored') : 'Empty')
        : structure.slot === 'campfire' ? 'Recover health' : '',
      action: ({ crate: 'Open storage', bench: 'Use workbench', campfire: 'Rest', fence: 'Manage' })[structure.slot] ?? 'Use',
    };
  }
  const site = hit.site;
  const action = [
    state.timber || state.built ? 'Inspect' : 'Gather timber',
    state.rush || state.rope || state.built ? 'Inspect' : 'Cut rushes',
    state.objective === 2 ? 'Braid ferry rope' : 'Open recipes',
    state.built ? 'Inspect' : 'Repair crossing',
    state.bell ? 'Inspect' : 'Ring the bell',
    'Talk',
    'Talk',
  ][site];
  if (!action) return null;
  const detail = site === 5 || site === 6 ? activity(site) : '';
  return { name: siteName(site), detail, action: ['Unconscious', 'Dead'].includes(detail) ? 'Inspect' : action };
}

export function showTarget(info) {
  const panel = byId('target');
  panel.hidden = !info;
  panel.classList.toggle('target-project', !!info?.project);
  if (!info) return;
  byId('target-name').textContent = info.name;
  const detail = byId('target-detail');
  detail.textContent = info.detail;
  detail.hidden = !info.detail;
  const action = byId('target-action');
  action.textContent = info.action;
  action.disabled = !!info.disabled;
  const meter = byId('target-meter');
  meter.hidden = !info.meter;
  if (info.meter) {
    meter.setAttribute('aria-label', info.meterLabel ?? 'Target remaining');
    meter.max = info.meter[1];
    meter.value = info.meter[0];
  }
}

export function showHover(info, pointer) {
  const label = byId('target-hover');
  label.hidden = !info || !pointer;
  if (label.hidden) return;
  const text = info.name + (info.detail ? ' · ' + info.detail : '');
  if (label.textContent !== text) label.textContent = text;
  label.style.left = Math.min(innerWidth - label.offsetWidth - 8, pointer.x + 13) + 'px';
  label.style.top = Math.max(8, pointer.y - label.offsetHeight - 8) + 'px';
}
