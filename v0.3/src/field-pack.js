import { actionIcon } from './action-icons.js';
import { campfireCooking, projectStatus, resourceCue, resourceDetail, structureCue } from './target-ui.js';

const supplyIcons = { wood: 'timber', reeds: 'reeds', rope: 'rope', stone: 'stone', copper: 'ore', herb: 'reeds' };
const gatheringTools = {
  hatchet: { icon: 'timber', note: 'Gathers two timber per cut' },
  pickaxe: { icon: 'ore', note: 'Gathers more stone and mines copper' },
  sickle: { icon: 'reeds', note: 'Gathers two bundles of rushes or herbs' },
};
const itemNotes = {
  wood: 'Timber · Oven fuel & construction',
  reeds: 'River rushes · Rope & thatch',
  rope: 'Braided line · Crossing & tackle',
  stone: 'Cut schist · Footings & hearths',
  copper: 'Raw ore · Smithing & trade',
  herb: 'River herbs · Dressings & remedies',
  bread: 'Warm oat loaf · Field ration',
  rabbit: 'Fresh catch · Cook at a fire',
  'roast-rabbit': 'Hot roast · Hearty recovery',
  dressing: 'Clean linen & herbs · Wound care',
  cloth: 'Woven linen · Trade & dressings',
};
const packCategories = [
  { id: 'all', label: 'All' },
  { id: 'provisions', label: 'Provisions' },
  { id: 'materials', label: 'Materials' },
  { id: 'gear', label: 'Gear' },
];
function itemCategory(item) {
  if (Object.hasOwn(gatheringTools, item.id)) return 'gear';
  if (item.recovery > 0 || item.id === 'rabbit') return 'provisions';
  return 'materials';
}

function packButton(label, tone, icon) {
  const button = document.createElement('button');
  button.type = 'button';
  button.dataset.actionTone = tone;
  button.append(actionIcon(icon), label);
  return button;
}

export function fieldPack(core, view, focusWorld) {
  const find = (id) => document.getElementById(id);
  const pack = find('field-pack');
  const bag = find('field-inventory');
  const recipes = find('field-recipes');
  const placement = find('placement');
  const status = find('placement-status');
  const packToggle = find('pack-toggle');
  const tabs = { items: find('items-toggle'), craft: find('supplies-toggle'), place: find('build-toggle') };
  let data, context, tab, blueprint, tile, rotation, structureId, lastReach;
  let grid = false;
  let category = 'all';
  const filterBar = document.createElement('div');
  filterBar.className = 'pack-filters';
  filterBar.setAttribute('role', 'group');
  filterBar.setAttribute('aria-label', 'Filter supplies');
  bag.before(filterBar);

  function draw() {
    if (!tab || !data) return;
    const itemsPage = tab === 'items';
    const empty = find('field-empty');
    empty.hidden = true;
    recipes.hidden = itemsPage;
    const focusedProvision = document.activeElement?.dataset.provision;
    const focusedFilter = document.activeElement?.dataset.packCategory;
    const focusedCoat = document.activeElement?.id === 'padded-coat';
    pack.querySelector('.pack-pages').hidden = tab === 'structure';
    find('field-skills').hidden = tab !== 'craft';
    find('field-resources').hidden = tab !== 'craft' || context.room >= 0;
    find('field-structures').hidden = tab !== 'place' || data.placements.length === 0;
    if (tab === 'structure') {
      filterBar.hidden = true;
      drawStructure();
      return;
    }
    find('field-title').textContent = 'Pack';
    const hasItems = context.ownsPaddedCoat || data.inventory.some(({ count }) => count > 0);
    filterBar.hidden = !itemsPage || !hasItems;
    if (!filterBar.hidden) {
      filterBar.replaceChildren(...packCategories.map(({ id, label }) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.textContent = label;
        btn.dataset.packCategory = id;
        btn.setAttribute('aria-pressed', String(category === id));
        btn.onclick = () => { category = id; draw(); };
        return btn;
      }));
    }
    if (focusedFilter) {
      const filter = !filterBar.hidden && filterBar.querySelector(`[data-pack-category="${CSS.escape(focusedFilter)}"]`);
      (filter || find('pack-close')).focus({ preventScroll: true });
    }
    bag.hidden = !itemsPage;
    const shownItems = itemsPage ? data.inventory.filter((item) => item.count > 0 && (category === 'all' || category === itemCategory(item))) : [];
    bag.replaceChildren(...shownItems.map((item) => {
      const row = document.createElement('li');
      const count = document.createElement('strong');
      count.textContent = item.count;
      const info = document.createElement('span');
      info.className = 'pack-item-label';
      info.append(item.name);
      const tool = gatheringTools[item.id];
      const description = tool?.note ?? itemNotes[item.id];
      if (description) {
        const note = document.createElement('small');
        note.textContent = description;
        info.append(note);
      }
      row.append(actionIcon(tool?.icon ?? supplyIcons[item.id] ?? (item.recovery ? 'hit-points' : 'craft')), info, count);
      if (item.recovery > 0) {
        const verb = item.id === 'dressing' ? 'Apply' : 'Eat';
        const use = packButton(item.canUse ? `${verb} · +${item.healing} HP` : verb, 'recovery', 'hit-points');
        use.dataset.provision = item.id;
        const healing = item.canUse ? ` · Recover ${item.healing} HP` : '';
        use.setAttribute('aria-label', `${verb} ${item.name}${healing}`);
        use.disabled = !item.canUse;
        const capped = item.canUse && item.healing < item.recovery;
        const detail = item.useBlock || (capped ? `Only ${item.healing} HP missing.` : '');
        use.title = item.canUse ? `Recover ${item.healing} HP.` : item.useBlock;
        if (detail) {
          const note = document.createElement('small');
          note.id = `pack-use-${item.id}`;
          note.textContent = detail;
          info.append(note);
          use.setAttribute('aria-describedby', note.id);
        }
        use.onclick = () => core.UseProvision(item.id);
        row.append(use);
      }
      return row;
    }));
    if (focusedProvision) {
      const button = bag.querySelector(`[data-provision="${CSS.escape(focusedProvision)}"]:enabled`)
        ?? bag.querySelector('[data-provision]:enabled');
      (button ?? find('pack-close')).focus({ preventScroll: true });
    }
    if (itemsPage && context.ownsPaddedCoat && (category === 'all' || category === 'gear')) {
      const row = document.createElement('li');
      const equipped = context.paddedCoatEquipped;
      const toggle = packButton(equipped ? 'Remove' : 'Wear', 'defense', 'armor-class');
      toggle.id = 'padded-coat';
      toggle.disabled = context.heldResident >= 0;
      toggle.setAttribute('aria-label', equipped ? 'Remove padded coat' : 'Wear padded coat');
      toggle.title = 'Padded coat gives +1 Armor Class and slows movement.';
      toggle.onclick = () => core.SetPaddedCoat(!equipped);
      const gearInfo = document.createElement('span');
      gearInfo.className = 'pack-item-label';
      const gearNote = document.createElement('small');
      gearNote.textContent = '+1 AC · Light armor';
      gearInfo.append('Padded coat', gearNote);
      row.append(actionIcon('armor-class'), gearInfo, toggle);
      bag.append(row);
      if (focusedCoat) (toggle.disabled ? find('pack-close') : toggle).focus({ preventScroll: true });
    }
    if (itemsPage) {
      empty.hidden = bag.childElementCount > 0;
      empty.textContent = hasItems ? 'Nothing in this category.' : 'Your pack is empty.';
      find('field-note').textContent = '';
      recipes.replaceChildren();
      return;
    }
    find('skill-list').replaceChildren(...(data.skills || []).map((skill) => {
      const row = document.createElement('li');
      const label = document.createElement('label');
      const progress = document.createElement('progress');
      label.textContent = skill.name + ' · Level ' + skill.level + ' · ' + skill.xp + ' / ' + skill.next;
      progress.max = skill.next;
      progress.value = skill.xp;
      label.append(progress);
      row.append(label);
      return row;
    }));
    const focused = document.activeElement?.dataset;
    const recipePriority = recipe => recipe.approaching || recipe.batch > 0 ? 0 : recipe.canMake ? 1 : 2;
    const availableRecipes = data.recipes.filter((recipe) => {
      if (recipe.kind !== tab) return false;
      const supply = recipe.id === 'roast-rabbit' ? 'rabbit' : recipe.id === 'dressing' ? 'cloth' : '';
      return !supply || recipe.batch > 0 || data.inventory.some((item) => item.id === supply && item.count > 0);
    });
    if (tab === 'craft') availableRecipes.sort((a, b) => recipePriority(a) - recipePriority(b));
    recipes.replaceChildren(...availableRecipes.map((recipe) => {
      const row = document.createElement('li');
      const plan = tab === 'place';
      const product = recipe.id === 'rope' ? 'rope' : recipe.name;
      let label = plan ? 'Plan ' + recipe.name : recipe.id === 'rope' || recipe.station === 'fire' ? recipe.name : 'Make ' + product;
      if (recipe.batch > 0) label = (recipe.working ? 'Making ' :
        recipe.progress >= recipe.workRequired ? 'Collect ' : 'Resume making ') + product;
      if (recipe.approaching) label = recipe.id === 'dressing' ? 'Walking to the herbalist’s table'
        : recipe.station === 'fire' ? 'Walking to a campfire' : 'Walking to a workbench';
      const button = packButton(label, plan ? 'build' : 'craft', plan ? 'build' : recipe.id === 'rope' ? 'rope' : 'craft');
      const cost = document.createElement('small');
      button.dataset.recipe = recipe.id;
      button.title = recipe.description;
      recipe.cost.forEach(({ id, count, name }, index) => {
        if (index) cost.append(' · ');
        const ingredient = document.createElement('span');
        const owned = data.inventory.find((item) => item.id === id)?.count ?? 0;
        ingredient.textContent = (owned < count ? owned + '/' + count : count) + ' ' + name;
        if (owned < count) ingredient.className = 'field-material-short';
        cost.append(ingredient);
      });
      if (recipe.batch > 0) {
        cost.textContent = recipe.progress + ' / ' + recipe.workRequired + ' work steps · ' + recipe.batch + ' paid for';
      }
      if (recipe.approaching && recipe.batch === 0) cost.textContent = product;
      if (recipe.block && recipe.block !== 'Missing materials.') cost.append(' · ' + recipe.block);
      button.append(cost);
      button.disabled = tab === 'craft' && !recipe.canMake;
      button.onclick = () => {
        if (tab === 'place') begin(recipe);
        else core.Craft(recipe.id);
      };
      if (recipe.approaching || recipe.batch > 0) {
        const actions = document.createElement('div');
        actions.className = 'field-recipe-actions';
        const cancel = packButton(recipe.approaching ? 'Stop' : 'Cancel', 'neutral', 'back');
        cancel.dataset.cancelRecipe = recipe.id;
        cancel.setAttribute('aria-label', recipe.approaching ? 'Stop walking to make ' + product : 'Cancel making ' + product);
        const cancelDetail = recipe.approaching ? 'Stop walking and keep any paid work.' :
          recipe.cancelBlock || (recipe.cancelSpendsMaterials
            ? 'Cancelling spends the materials in the unfinished item.'
            : 'Collect finished items and return materials for work that has not started.');
        cancel.title = cancelDetail;
        cancel.disabled = !recipe.approaching && Boolean(recipe.cancelBlock);
        cancel.onclick = () => recipe.approaching ? core.CancelAction() : core.CancelCraft(recipe.id);
        actions.append(button, cancel);
        row.append(actions);
        if (!recipe.approaching && (recipe.cancelBlock || recipe.cancelSpendsMaterials)) {
          const detail = document.createElement('small');
          detail.id = `craft-cancel-${recipe.id}`;
          detail.textContent = cancelDetail;
          cancel.setAttribute('aria-describedby', detail.id);
          row.append(detail);
        }
      } else if (tab === 'craft' && recipe.maxBatch > 1) {
        const actions = document.createElement('div');
        const batch = packButton('×' + recipe.maxBatch, 'craft', 'craft');
        actions.className = 'field-recipe-actions';
        batch.dataset.recipeBatch = recipe.id;
        batch.title = recipe.name + ', make ' + recipe.maxBatch;
        batch.setAttribute('aria-label', batch.title);
        batch.onclick = () => core.CraftBatch(recipe.id, recipe.maxBatch);
        actions.append(button, batch);
        row.append(actions);
      } else row.append(button);
      if (!recipe.approaching && (recipe.station === 'bench' || recipe.station === 'fire')) {
        const label = document.createElement('small');
        label.textContent = recipe.station === 'bench' ? 'At a workbench' : 'At a campfire';
        row.append(label);
      }
      return row;
    }));
    find('field-note').textContent = tab === 'craft'
      ? ''
      : 'Stake a plan, then bring materials to build it.';
    const focusedRecipe = focused?.recipeBatch ?? focused?.cancelRecipe ?? focused?.recipe;
    if (focusedRecipe) {
      const id = CSS.escape(focusedRecipe);
      const attribute = focused.recipeBatch ? 'data-recipe-batch' : focused.cancelRecipe ? 'data-cancel-recipe' : 'data-recipe';
      const replacement = recipes.querySelector(`[${attribute}="${id}"]:enabled`) ??
        recipes.querySelector(`[data-recipe="${id}"]:enabled, [data-cancel-recipe="${id}"]:enabled`);
      (replacement ?? tabs[tab]).focus({ preventScroll: true });
    }
    if (find('field-resources').open && tab === 'craft') drawResources();
    if (find('field-structures').open && tab === 'place') drawStructures();
  }

  function drawStructures() {
    const rows = data.placements.map((structure) => {
      const row = document.createElement('li');
      const { tone, icon } = structure.project ? { tone: 'build', icon: 'build' } : structureCue(structure.slot);
      const review = structure.project || structure.slot !== 'crate';
      const label = (review ? `Review ${structure.name}${structure.project ? ' plan' : ''}` : `Visit ${structure.name}`)
        + ' · Hex ' + structure.q + ', ' + structure.r;
      const button = packButton(label, tone, icon);
      button.onclick = () => {
        if (review) openStructure(structure.id);
        else {
          close();
          core.VisitPlacement(structure.id);
        }
        focusWorld();
      };
      row.append(button);
      return row;
    });
    find('structure-list').replaceChildren(...rows);
  }

  function openStructure(id) {
    structureId = id;
    tab = 'structure';
    pack.hidden = false;
    packToggle.setAttribute('aria-expanded', 'false');
    draw();
  }

  function drawResources() {
    if (!data || !context) return;
    const closest = new Map();
    for (const node of data.nodes) {
      if (node.stage !== 'stump' && node.remaining <= 0) continue;
      const distance = Math.hypot(context.x - node.x, context.z - node.z);
      if (!context.built && Math.sign(node.x) !== Math.sign(context.x)) continue;
      if (!closest.has(node.name) || closest.get(node.name).distance > distance)
        closest.set(node.name, { ...node, distance });
    }
    const rows = [...closest.values()].sort((a, b) => a.distance - b.distance).map((node) => {
      const row = document.createElement('li');
      const { action, tone, icon } = resourceCue(node);
      const button = packButton(action, tone, icon);
      const location = document.createElement('small');
      location.textContent = node.name + ' · ' + Math.round(node.distance) + ' m · ' + resourceDetail(node);
      button.disabled = !!node.block;
      button.append(location);
      button.dataset.resource = node.id;
      button.onclick = () => {
        close();
        focusWorld();
        core.HarvestNode(node.id);
      };
      row.append(button);
      return row;
    });
    find('resource-list').replaceChildren(...rows);
  }

  function drawStructure() {
    const structure = data.placements.find(({ id }) => id === structureId);
    if (!structure) {
      close();
      return;
    }
    const reachable = core.CanUsePlacement(structure.id);
    lastReach = reachable;
    if (structure.project) {
      drawProject(structure);
      return;
    }
    find('field-title').textContent = structure.name;
    bag.hidden = structure.slot !== 'crate';
    const focusedTransfer = document.activeElement?.dataset.transfer;
    const transferList = (list, items, direction, heading) => {
      const section = document.createElement('li');
      section.className = 'field-caption';
      section.textContent = heading;
      list.replaceChildren(section);
      const destination = direction > 0 ? 'crate' : 'pack';
      for (const item of items.filter(({ count, bound }) => count > 0 && !bound)) {
        const row = document.createElement('li');
        const label = (direction > 0 ? 'Store ' : 'Take ') + item.name + ' (' + item.count + ')';
        const limit = Math.min(item.count, core.TransferSpace(structure.id, item.id, direction > 0));
        const key = destination + ':' + item.id;
        const button = packButton(label, 'storage', direction > 0 ? 'storage' : 'inventory');
        button.dataset.transfer = key;
        button.disabled = !reachable || limit === 0;
        button.onclick = () => core.Transfer(structure.id, item.id, direction);
        if (limit > 1) {
          const actions = document.createElement('div');
          actions.className = 'field-recipe-actions';
          const stack = packButton('Move ' + limit, 'storage', direction > 0 ? 'storage' : 'inventory');
          stack.setAttribute('aria-label', 'Move ' + limit + ' × ' + item.name + ' to ' + destination);
          stack.dataset.transfer = key + ':stack';
          stack.disabled = !reachable;
          stack.onclick = () => core.Transfer(structure.id, item.id, direction * limit);
          actions.append(button, stack);
          row.append(actions);
        } else row.append(button);
        if (limit < item.count) {
          const note = document.createElement('small');
          note.id = 'transfer-room-' + destination + '-' + item.id;
          note.textContent = limit ? `Only ${limit} of ${item.count} fit in the ${destination}.`
            : `No room for more in the ${destination}.`;
          button.setAttribute('aria-describedby', note.id);
          row.append(note);
        }
        list.append(row);
      }
      if (list.children.length === 1) {
        const empty = document.createElement('li');
        empty.textContent = 'Empty';
        list.append(empty);
      }
    };
    recipes.replaceChildren();
    if (structure.slot === 'crate') {
      transferList(bag, data.inventory, 1, 'In your pack');
      transferList(recipes, structure.stored, -1, 'In the crate');
      if (focusedTransfer) {
        const controls = [...pack.querySelectorAll('[data-transfer]:enabled')];
        const focus = controls.find(control => control.dataset.transfer === focusedTransfer)
          ?? controls.find(control => control.dataset.transfer === focusedTransfer.replace(/:stack$/, ''))
          ?? controls[0] ?? find('pack-close');
        focus.focus({ preventScroll: true });
      }
    }
    if (structure.slot === 'bench' || structure.slot === 'campfire') {
      const row = document.createElement('li');
      const { tone, icon } = structureCue(structure.slot);
      const use = packButton(structure.slot === 'bench' ? 'Open tool recipes' : 'Rest by the fire', tone, icon);
      const rest = structure.slot === 'campfire';
      const block = rest ? core.CampfireRestBlock(structure.id) : '';
      use.disabled = !reachable || !!block;
      if (rest) {
        const detail = document.createElement('small');
        detail.textContent = block || core.RestPreview(false);
        use.append(detail);
      }
      use.onclick = () => {
        if (structure.slot === 'bench') toggle('craft');
        else core.VisitPlacement(structure.id);
      };
      row.append(use);
      recipes.append(row);
    }
    if (structure.slot === 'campfire') {
      const cooking = campfireCooking(data);
      if (cooking) {
        const row = document.createElement('li');
        const cook = packButton(cooking.action, cooking.tone, cooking.icon);
        cook.disabled = cooking.disabled;
        cook.title = cooking.detail;
        cook.onclick = () => { close(); focusWorld(); core.CookAtCampfire(structure.id); };
        row.append(cook);
        recipes.append(row);
      }
    }
    const row = document.createElement('li');
    const remove = packButton(structure.slot === 'crate' ? 'Dismantle empty crate' : 'Dismantle', 'build', 'build');
    const removalBlock = core.PlacementRemovalBlock(structure.id);
    remove.disabled = !!removalBlock;
    remove.onclick = () => core.Remove(structure.id);
    row.append(remove);
    recipes.append(row);
    if (!reachable) {
      const visit = packButton('Walk over', 'movement', 'movement');
      visit.onclick = () => { close(); focusWorld(); core.ManagePlacement(structure.id); };
      const row = document.createElement('li');
      row.append(visit);
      recipes.prepend(row);
    }
    const note = structure.slot === 'crate'
      ? 'Move one item or as much of the stack as space allows.'
      : 'Dismantling returns the construction materials.';
    find('field-note').textContent = removalBlock || note;
  }

  function drawProject(structure) {
    find('field-title').textContent = structure.name + ' plan';
    bag.hidden = false;
    const status = projectStatus(structure, data.inventory);
    bag.replaceChildren(...status.materials.map(({ name, delivered, total }) => {
      const row = document.createElement('li');
      const count = document.createElement('strong');
      count.textContent = delivered + ' / ' + total;
      row.append(name, count);
      return row;
    }));
    const labor = document.createElement('li');
    const progress = document.createElement('strong');
    progress.textContent = structure.workDone + ' / ' + structure.workRequired;
    labor.append('Construction work', progress);
    bag.append(labor);
    const work = document.createElement('li');
    const use = packButton(status.action, status.tone, status.icon);
    use.disabled = status.disabled;
    use.onclick = () => {
      close();
      focusWorld();
      core.VisitPlacement(structure.id);
    };
    work.append(use);
    const action = document.createElement('li');
    const cancel = packButton('Cancel plan', 'neutral', 'back');
    const removalBlock = core.PlacementRemovalBlock(structure.id);
    cancel.disabled = !!removalBlock;
    cancel.onclick = () => core.Remove(structure.id);
    action.append(cancel);
    recipes.replaceChildren(work, action);
    const funding = 'Materials on site cover ' + structure.workFunded + ' of ' + structure.workRequired + ' work steps. ';
    find('field-note').textContent = funding + (removalBlock || 'Cancelling returns delivered materials to your pack.');
  }

  function close() {
    tab = undefined;
    pack.hidden = true;
    packToggle.setAttribute('aria-expanded', 'false');
  }

  function toggle(next) {
    if (tab === next) {
      close();
      focusWorld();
      return;
    }
    open(next);
  }

  function open(next, focus = find('pack-close')) {
    cancelPlacement(false);
    tab = next;
    pack.hidden = false;
    packToggle.setAttribute('aria-expanded', 'true');
    for (const [name, button] of Object.entries(tabs)) {
      button.setAttribute('aria-pressed', String(name === tab));
    }
    draw();
    focus.focus({ preventScroll: true });
  }

  function begin(recipe) {
    close();
    blueprint = recipe;
    rotation = 0;
    tile = undefined;
    placement.hidden = false;
    find('placement-name').textContent = recipe.name;
    refreshPlacement();
    view.setGridVisible?.(true);
    focusWorld();
  }

  function refreshPlacement() {
    const result = tile?.placement;
    const message = !result ? 'Click an open hex to stake the plan.'
      : result.ok ? 'Click to stake the plan.'
      : result.reason || 'This hex is occupied.';
    if (status.textContent !== message) status.textContent = message;
  }

  let nextPlacementCheck = 0;

  function select(x, y) {
    tile = view.preview(x, y, blueprint.id, rotation);
    refreshPlacement();
  }

  function recheckPlacement() {
    if (!tile) return;
    tile = view.previewTile(tile.x, tile.z, blueprint.id, rotation);
    refreshPlacement();
  }

  function cancelPlacement(focus = true) {
    if (!blueprint) return false;
    blueprint = tile = undefined;
    placement.hidden = true;
    view.setGridVisible?.(grid);
    view.clearPreview();
    if (focus) focusWorld();
    return true;
  }

  function rotate() {
    rotation = (rotation + 1) % 6;
    recheckPlacement();
  }

  function toggleGrid() {
    grid = !grid;
    const toggle = find('grid-toggle');
    toggle.setAttribute('aria-pressed', String(grid));
    find('grid-label').textContent = grid ? 'Hide hex grid' : 'Show hex grid';
    view.setGridVisible?.(grid || !!blueprint);
    if (!grid && !blueprint) view.clearPreview();
  }

  function stakePlan() {
    const selected = tile?.placement;
    if (!selected?.ok) return;
    if (core.Place(blueprint.id, selected.x, selected.z, rotation) !== false) cancelPlacement();
    else recheckPlacement();
  }
  find('placement-rotate').onclick = rotate;
  find('placement-cancel').onclick = () => cancelPlacement();
  find('field-resources').ontoggle = () => { if (find('field-resources').open) drawResources(); };
  find('field-structures').ontoggle = () => {
    if (find('field-structures').open) drawStructures();
  };
  find('pack-close').onclick = () => { close(); focusWorld(); };
  packToggle.onclick = () => {
    if (tab && tab !== 'structure') { close(); focusWorld(); }
    else open('items');
  };
  for (const [name, button] of Object.entries(tabs)) {
    button.onclick = () => open(name, button);
  }
  find('grid-toggle').onclick = toggleGrid;

  return {
    update(world, nearby) {
      data = world;
      context = nearby;
      tabs.place.hidden = nearby.room >= 0 || nearby.heldResident >= 0;
      draw();
    },
    openStructure,
    close,
    checkReach(now) {
      if (tab === 'structure' && core.CanUsePlacement(structureId) !== lastReach) draw();
      if (!tile?.placement || now < nextPlacementCheck) return;
      nextPlacementCheck = now + 100;
      recheckPlacement();
    },
    reset() { close(); cancelPlacement(false); },
    escape() {
      if (cancelPlacement()) return true;
      if (!tab) return false;
      close();
      focusWorld();
      return true;
    },
    open, toggle, toggleGrid,
    turn() {
      if (!blueprint) return false;
      rotate();
      return true;
    },
    pick(x, y) {
      if (!blueprint) return false;
      select(x, y);
      stakePlan();
      return true;
    },
    hover(x, y) {
      if (blueprint) select(x, y);
      else if (grid && !blueprint) view.preview(x, y);
    },
    get placing() { return !!blueprint; },
    get opened() { return !!tab; },
  };
}
