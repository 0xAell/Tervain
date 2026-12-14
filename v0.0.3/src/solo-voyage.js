const names = { bed: 'Sleeping berth', galley: 'Galley', storage: 'Cargo chests', chart: 'Chart table', helm: 'Helm' };
const stageNames = { frame: 'Wagon frame', wheels: 'Running gear', cabin: 'Cabin', ready: 'Caravan' };
const stageActions = { frame: 'Work on frame', wheels: 'Fit wheelsets', cabin: 'Raise cabin' };
const siteKinds = new Set(['stakekeeper', 'cartwright', 'hearthkeeper', 'scout', 'surveyor', 'stable', 'yard', 'landing', 'waymark']);
const people = new Set(['stakekeeper', 'cartwright', 'hearthkeeper', 'scout', 'surveyor']);

export function voyageInterface(io) {
  const { node, button, row, action, setDrawer, item, owned, craftRows, crownText, same } = io;
  const world = () => io.state();
  const site = id => world().sites.find(entry => entry.id === (id === 'elin' ? 'steward' : id === 'stranded-surveyor' ? 'wren' : id));
  const caravan = () => world().caravan;
  const voyage = () => world().voyage;
  const add = (kind, id = '', qty = 1) => action('caravan-' + kind, caravan().exists ? caravan() : world().player, id, qty);
  const open = id => {
    const at = site(id);
    return at && action('use', at);
  };
  const onDeck = id => add('use', id);
  const hitchReady = c => !!c.firstHitch && !!c.secondHitch;
  const berth = id => voyage().landings.find(entry => entry.id === id);
  const atMarker = target => site(target)?.kind === 'landing';

  function hint() {
    const { crew, caravan: c, voyage: v, placements } = world();
    if (!crew) return null;
    if (c.aboard) {
      if (v.refitMode) return ['Work on the slipway', 'The crew is moving the hull onto its new rig. Walk the cabin while they work.'];
      if (c.travelling) return [c.mode === 'ship' ? 'Under way' : 'On the road',
        v.hasPilot ? 'Ida is following the chart. Your cabin and cargo are open while you travel.' : 'Stay by the helm until you reach your stop.',
        'Stop caravan', () => add('halt')];
      if (v.nearLanding && (c.mode === 'ship' || v.riverRigged || owned(29))) return [
        c.mode === 'land' ? 'The hull can float here' : 'Make landfall',
        c.mode === 'land' ? 'Ida can fit the river rig at this slip. Your cabin and cargo go with you.' : 'Tie up here, or have Ida put the wagon back on wheels.',
        c.mode === 'land' ? 'Refit as ship' : 'Step off', () => add(c.mode === 'land' ? 'refit' : 'leave', v.nearLanding)];
      if (c.mode === 'land' && !hitchReady(c)) return ['Harness your team', 'Buy two animals at the stockyard and hitch them from the yard panel.',
        'Step off', () => add('leave')];
      return ['Your traveling home', 'Walk to a fixture or open the chart. Choose a destination to travel with your cabin and cargo.',
        'Open chart', () => onDeck('chart')];
    }
    if (!crew.briefed) return null;
    if (crew.mysterySolved) return ['The Bell Ledger is closed', 'Elin has the missing names. The wagon, ship and settled workshops are yours to keep using.',
      'Open journal', () => setDrawer('journal')];
    const stake = placements.find(entry => entry.kind === 'claim');
    if (!owned(8)) return ['Make your first tool', 'Gather two timber and one fieldstone and carve a wooden mallet.',
      'Open handcraft', () => setDrawer('craft')];
    if (!stake) return ['Stake a homestead', 'Braid reeds into cord. Lay a claim with timber, fieldstone and cord before you head out.',
      'Open plans', () => setDrawer('build')];
    if (stake.stage === 'project') return ['Finish the claim stake', 'Bring the remaining materials, then work the stake.',
      'Go to stake', () => action('use', stake)];
    if (!crew.hasDriver && !c.exists && !owned(27)) return ['Make running gear', 'The common bench cuts planks and turns planks and cord into a wheelset.',
      'Use common bench', () => open('settlement-bench')];
    if (!crew.hasDriver && (owned(27) || c.stage === 'ready')) return ['Work with Ida', 'Talk to the wheelwright by the wagon yard. Earn her trust and save 12 crowns for her first wage.',
      'Speak to Ida', () => open('ida')];
    if (!c.exists) return ['Lay out the wagon frame', 'Use Ida’s yard to assemble a wagon you can walk inside.',
      'Go to wagon yard', () => open('caravan-yard')];
    if (c.stage !== 'ready') return [stageNames[c.stage],
      c.buildRemaining > 0 ? 'The crew is working on this stage.' : 'Make the remaining parts on the common bench and deliver them to the wagon.',
      'Inspect caravan', () => add('inspect')];
    if (c.animals.length < 2) return ['Buy a draft team', 'Choose two animals at the stockyard. Sell surplus goods or help fulfill an order to earn crowns.',
      'Visit stockyard', () => open('stable')];
    if (!hitchReady(c)) return ['Hitch the draft team', 'Choose a pair and harness it together beside the caravan.',
      'Inspect caravan', () => add('inspect')];
    const lead = crew.lead;
    if (!lead) return null;
    if (lead.target === 'greywake-slip' && !v.riverRigged && !owned(29)) return [
      'Fit the wagon for the river', 'Shape river fittings at the common bench. You can reuse them at any surveyed slipway.',
      'Use common bench', () => open('settlement-bench')];
    const destination = site(lead.target);
    if (destination) {
      if (atMarker(lead.target) && c.mode === 'land' && lead.target === 'reedbridge-landing') return [
        'Follow the river to Reedbridge', 'Board at Greywake Slip and refit. Plot the river course from the chart table.',
        'Board caravan', () => add('enter')];
      return [lead.title, lead.text, destination.kind === 'waymark' ? 'Investigate' : people.has(destination.kind) ? 'Speak' : 'Go there',
        () => lead.target === 'bellbarrow-rubbing' ? action('discover', destination, 'rubbing') : action('use', destination)];
    }
    return [lead.title, lead.text, 'Open journal', () => setDrawer('journal')];
  }

  function target(hit) {
    const c = caravan();
    if (hit.kind === 'caravan-fixture') return { title: names[hit.fixture], icon: hit.fixture === 'storage' ? 'storage' : 'craft',
      detail: hit.fixture === 'helm' ? 'Guide the team or bring the wagon to a stop.' : '',
      controls: [[hit.fixture === 'chart' ? 'Open chart' : 'Use ' + names[hit.fixture].toLowerCase(), () => onDeck(hit.fixture)]] };
    if (!c.aboard && c.exists && (hit.kind === 'caravan' || same(hit, c))) return {
      title: c.stage === 'ready' ? (c.mode === 'ship' ? 'Caravan barge' : 'Caravan wagon') : stageNames[c.stage], icon: 'movement',
      detail: c.stage === 'ready' ? (c.mode === 'ship' ? 'The cabin and cargo can travel by water.' : 'Your home on the road.') : 'A place to assemble your traveling home.',
      controls: [...(c.stage === 'ready' ? [['Board caravan', () => add('enter')]] : []), ['Inspect caravan', () => add('inspect')]] };
    const place = world().sites.find(entry => same(hit, entry));
    if (!place || !siteKinds.has(place.kind)) return null;
    const resident = world().crew.npcs.find(npc => npc.id === place.id || npc.id === 'elin' && place.id === 'steward');
    const label = people.has(place.kind) ? 'Speak' : place.kind === 'waymark' ? 'Investigate' : place.kind === 'landing' ? 'Inspect slipway' : 'Open ' + (place.kind === 'yard' ? 'wagon yard' : 'stockyard');
    return { title: place.name, icon: resident ? 'talk' : place.kind === 'waymark' || place.kind === 'landing' ? 'objective' : 'build',
      detail: resident?.occupation ?? (place.kind === 'landing' ? 'Surveyed transfer between road and river.' : ''),
      controls: [[label, () => action('use', place)]] };
  }

  function dialog(station) {
    const { crew, contracts } = world();
    const line = crew.dialogue;
    const result = [];
    if (line) {
      result.push(node('blockquote', line.line, 'solo-dialogue'));
      if (crew.lastRoll?.npc === line.id) {
        const roll = crew.lastRoll;
        result.push(node('p', `${roll.skill[0].toUpperCase() + roll.skill.slice(1)} · ${roll.die} ${roll.modifier < 0 ? '−' : '+'} ${Math.abs(roll.modifier)} = ${roll.total} against DC ${roll.dc} · ${roll.success ? 'Success' : 'Failure'}`,
          `solo-roll ${roll.success ? 'succeeded' : 'failed'}`));
      }
      for (const choice of line.choices) {
        const type = choice.id === 'check' || choice.id === 'steady-wren' ? 'check' : choice.id === 'hire' ? 'hire' : 'talk';
        const control = button(choice.label, () => action('crew-choice', station, line.id + '/' + choice.id), Boolean(choice.block));
        control.dataset.choice = type;
        const entry = node('div', null, 'solo-choice');
        entry.append(control);
        if (choice.block || choice.detail) entry.append(node('small', choice.block || choice.detail));
        result.push(entry);
      }
    }
    if (station.kind === 'crew') {
      const post = { ida: 'helm', fenn: 'galley', sable: 'chart' }[line?.id];
      if (post) result.push(button('Return to ' + names[post].toLowerCase(), () => onDeck(post)));
    }
    if (station.kind === 'cartwright') result.push(button('Go to wagon yard', () => open('caravan-yard')));
    if (station.kind === 'stakekeeper') {
      result.push(button('Rest at the commons', () => action('rest', station)), node('h3', 'Commissions'));
      for (const order of contracts?.offers ?? []) {
        const inputs = order.inputs.map(entry => `${owned(entry.item)}/${entry.count} ${item(entry.item).name.toLowerCase()}`).join(' · ');
        result.push(row(order.title, `${order.description} ${inputs} · ${crownText(order.crowns)}`, [
          button('Fulfill commission', () => action('fill-order', station, order.id), Boolean(order.block)),
        ], 'storage'));
      }
      if (!contracts?.offers.length) result.push(node('p', 'No work is posted. Check again after the next delivery.'));
    }
    return result;
  }

  function yard() {
    const c = caravan();
    if (!c.exists) return [node('p', 'Lay out the frame here, then make the pieces on the common bench.'),
      button('Lay out frame', () => add('found'), !owned(8))];
    if (c.stage !== 'ready') {
      const complete = c.needed.every(entry => c.delivered.find(stack => stack.item === entry.item)?.count === entry.count);
      const canSupply = c.needed.some(entry => owned(entry.item) > 0 && c.delivered.find(stack => stack.item === entry.item)?.count < entry.count);
      return [node('h3', stageNames[c.stage]), ...c.needed.map(entry => row(item(entry.item).name,
        `${c.delivered.find(stack => stack.item === entry.item)?.count ?? 0}/${entry.count} delivered · ${owned(entry.item)} in pack`)),
        ...(c.buildRemaining > 0 ? [node('p', 'Work in progress.', 'solo-refit')] : [
          button('Deliver materials', () => add('supply'), !canSupply),
          button(stageActions[c.stage], () => add('build'), !complete || !owned(8)),
        ])];
    }
    const picks = c.animals.flatMap((first, index) => c.animals.slice(index + 1).map(second => [first, second]));
    return [node('p', c.mode === 'ship' ? 'Your team rides in the stern stalls. They’ll be ready to hitch again when the wheels go back on.' :
      'The wagon cabin is ready. A pair of draft animals can pull it.'),
      ...(c.mode === 'land' ? picks.map(pair => {
        const display = pair.map(id => voyage().stock.find(animal => animal.id === id)?.name).join(' and ');
        return button(`Hitch ${display}`, () => add('hitch', pair.join('/')), c.firstHitch === pair[0] && c.secondHitch === pair[1]);
      }) : []),
      ...(!picks.length ? [button('Visit stockyard', () => open('stable'))] : []),
      button('Board caravan', () => add('enter'))];
  }

  function stockyard() {
    const c = caravan();
    return [node('p', 'Choose two animals to hitch at the wagon. The stockyard feeds them until they join your team.'),
      ...voyage().stock.map(animal => {
        const bought = c.animals.includes(animal.id);
        return row(animal.name + ' · ' + animal.breed, animal.detail + ' ' + crownText(animal.price), [
          button(bought ? 'In your care' : 'Buy ' + animal.name, () => add('purchase', animal.id), bought || world().crowns < animal.price),
        ], 'movement');
      })];
  }

  function routes(station) {
    const c = caravan();
    const v = voyage();
    const rows = [node('p', c.travelling ? (v.hasPilot ? 'Ida is following the plotted course.' : 'Keep at the helm while you travel.') :
      v.hasPilot ? 'Give Ida a destination. You can move about the cabin while she drives.' : 'You can plot a route from the helm, or hire Ida in Rillbank.')];
    const controls = [];
    if (c.travelling) controls.push(button('Stop caravan', () => add('halt')));
    if (v.canLeave) controls.push(button('Step off', () => add('leave')));
    if (c.mode === 'ship' && station.kind === 'helm') controls.push(button('Fish', () => add('fish'), c.travelling));
    if (v.refitMode) rows.push(node('p', 'The slipway crew is working.'));
    else if (v.nearLanding) controls.push(button(c.mode === 'land' ? 'Refit as ship' : 'Refit as wagon',
      () => add('refit', v.nearLanding), !v.hasPilot || c.mode === 'land' && !owned(29) && !v.riverRigged));
    if (controls.length) rows.push(row('Caravan', '', controls));
    if (station.kind === 'helm' && world().crew.hasDriver) rows.push(button('Talk to Ida', () => action('crew-talk', c, 'ida')));
    if (station.kind === 'chart' && world().crew.hasScout) rows.push(button('Talk to Sable', () => action('crew-talk', c, 'sable')));
    rows.push(button('Choose on map', () => setDrawer('map')));
    for (const landing of v.landings) {
      const place = site(landing.id);
      const label = 'Dock at ' + place.name;
      rows.push(row(place.name, c.mode === 'land' ? 'Slipway approach' : 'River berth',
        [button(label, () => action('caravan-route', place, place.id), v.nearLanding === place.id || Boolean(v.refitMode))], 'movement'));
    }
    if (c.mode === 'land') {
      for (const id of ['bellbarrow', 'caravan-yard', 'memory-ledger', 'saltwind-watch']) {
        const place = site(id);
        if (!place) continue;
        rows.push(row(place.name, 'Overland waypoint',
          [button('Travel to ' + place.name, () => action('caravan-route', place, place.id))], 'movement'));
      }
    }
    return rows;
  }

  function cargo() {
    const c = caravan();
    const entries = (stacks, inbound) => stacks.map(stack => row(item(stack.item).name, String(stack.count), [
      button(inbound ? 'Stow' : 'Take', event => add('transfer', (inbound ? 'in/' : 'out/') + stack.item, event.shiftKey ? stack.count : 1)),
    ], item(stack.item).kind === 'food' ? 'camp' : 'storage'));
    return [node('p', `${c.storageUsed}/${c.storageLimit} pockets used. Hold Shift to move a stack.`),
      ...(c.storage.length ? entries(c.storage, false) : [node('p', 'The hold is empty.')]),
      node('h3', 'In your pack'), ...entries(world().pack, true)];
  }

  function stationRows(station) {
    if (people.has(station.kind) || station.kind === 'crew') return dialog(station);
    if (station.kind === 'yard') return yard();
    if (station.kind === 'stable') return stockyard();
    if (station.kind === 'storage') return cargo();
    if (station.kind === 'bed') return [node('p', 'Rest here while you travel or while the caravan is parked.'),
      button('Sleep', () => add('rest'), Boolean(world().work))];
    if (station.kind === 'galley') return [
      ...(world().crew.hasQuartermaster ? [button('Talk to Fenn', () => action('crew-talk', caravan(), 'fenn'))] : []),
      ...craftRows('galley', world().player),
    ];
    if (station.kind === 'chart' || station.kind === 'helm') return routes(station);
    if (station.kind === 'landmark') {
      const spot = world().sites.find(entry => same(entry, station));
      const note = world().crew.journal.find(entry => entry.id === spot?.id);
      return [node('p', note?.text ?? 'Explore the area for details.'), ...(spot?.id === 'bellbarrow' ?
        [button('Take a rubbing', () => action('discover', spot, 'rubbing'), world().crew.journal.some(entry => entry.id === 'bellbarrow-rubbing'))] : [])];
    }
    return null;
  }

  function journal() {
    const { crew } = world();
    const heading = crew.mysterySolved ? 'The Bell Ledger' : crew.lead?.title ?? 'Rillbank Commons';
    return [node('h3', heading), ...(crew.lead && !crew.mysterySolved ? [node('p', crew.lead.text)] : []),
      ...crew.journal.slice().reverse().map(note => row(note.title, note.text, [], 'objective')),
      node('h3', 'Companions'), ...crew.npcs.filter(npc => npc.role && npc.available).map(npc =>
        row(npc.name, `${npc.occupation} · ${npc.hired ? 'On your roster' : npc.trust > 0 ? 'Trust earned' : 'Available to meet'}`, [], 'talk'))];
  }

  return { hint, target, stationRows, journal, berth };
}
