// Contextual, world-state-reactive speech for Westbank's living residents and neighbor exchanges.
// Pure functions so both the browser scene and Node unit tests can exercise every branch.

function stockOf(life, id) {
  return life?.goods?.find((good) => good.id === id)?.stock ?? 0;
}

function atBellNight(actor) {
  return actor.activity?.includes('Bell Night') ?? false;
}

const bellNightReplies = {
  baker: 'I brought the oven tally. Pip knows all the names by heart, but they want to hold the list themselves.',
  child: 'One stroke for each house. Merrit says to leave a breath before the last one.',
  trader: 'I usually count what each house owes. Tonight I only need to know their names.',
};

const unsoldReplies = {
  baker: 'These loaves are coming back with me. I’d rather share them at the oven than let them go stale on the counter.',
  hunter: 'The hunt’s done. Nella couldn’t take the whole catch, so I’ll bring the rest back to the commonwood.',
  herbalist: 'I’ll take these back to the drying rack. The leaves will keep if I hang them before noon.',
  runner: 'Nella couldn’t take the whole load. I’ll bring the remaining stone back with the next road tally.',
};

export function villagerReply(actor, life, state = {}) {
  if (!actor) return '';
  if (actor.unsoldCargo && unsoldReplies[actor.id]) return unsoldReplies[actor.id];
  if (atBellNight(actor)) return bellNightReplies[actor.id] ?? '';
  const bell = !!state.bell;
  const built = !!state.built;
  const open = !!life?.marketOpen;
  const fuel = life?.fuel ?? 3;
  const grain = life?.grain ?? 3;
  const bread = stockOf(life, 'bread');
  const rabbits = stockOf(life, 'rabbit');
  const hour = life?.hour ?? 8;

  switch (actor.id) {
    case 'freighter':
      return actor.carryCount > 0
        ? 'Grain for Merrit. I’ll put the sacks by the oven before the loaves go in.'
        : 'The sacks are down. I’ll check the bridge pins on my way back to Rillford.';
    case 'trader':
      if (life?.tradeRestriction) return 'I’m holding trade until the complaint is dealt with. You’ll find the record on the Westbank notice board.';
      if (!open) return 'Tally’s shut for the evening. Bring dry timber at first light and I’ll hold an oat loaf for you.';
      if (life?.vendorAtCounter === false) return 'Meet me at the counter. I need a moment to open the stall.';
      if (bell) return bread > 0
        ? 'That bell brought half the west road back to life. Fresh loaves on the front tray—timber keeps Merrit’s oven hot.'
        : 'With the crossing open, the grain carts will reach us by morning. Herbs and cloth are still on the counter.';
      if (bread === 0) return fuel === 0
        ? 'Bread shelf’s bare—Merrit ran out of oven wood. Trade me a timber and we’ll fire the stone again.'
        : 'There’s no bread on the tray just now. Ask Merrit about the next batch. I can show you what else is on the stall.';
      return 'Step up to the counter. I take firewood for a loaf. The price is marked on the tray.';
    case 'baker':
      if (life?.events?.some(event => event.kind === 'wagon-grain' && Math.floor(event.hour / 24) === life.day - 1))
        return 'The carters brought me grain from the wagon you freed. What we can bake today is already in the oven tally.';
      if (fuel === 0) return 'Oven stone’s gone cold—not a stick left in the bin. Trade timber at Nella’s stall and I’ll have loaves by dawn.';
      if (grain === 0) return 'Scraping the bottom of the flour sack while those grain carts sit across the mud. Fix that span and we’ll bake double.';
      if (bell) return 'Heard the Rillford bell right through the oven dome. Pip’s already sweeping the hearth for a full morning batch.';
      if (/putting a loaf aside/i.test(actor.activity)) return 'Setting one warm loaf aside on the cloth for Ruth. Nobody in Westbank should sleep hungry while my hearth’s lit.';
      if (actor.carry === 'bread') return 'Still too hot to hold bare-handed. Clear a step—Nella likes them stacked before the carters wake.';
      return 'Good ash-oak heat today. Idris checks the oven lease like a hawk, so I never waste a live coal.';
    case 'hunter':
      if (actor.condition === 'Empty-handed') return 'Left the south warren alone this morning—take every hare in spring and winter starves you.';
      if (/fire|wagon/i.test(actor.activity)) return 'Feet off the wet moss at last. Ruth keeps a steadier fire than half the inns on the salt road.';
      if (actor.carry === 'rabbit') return 'Clean morning along the alder edge. These are for Nella’s hooks. Best get them out of the sun.';
      return 'Alder commonwood’s quiet today. If you’re facing armored steel at the bridge, keep your eyes on their footwork.';
    case 'guard':
      if (life?.tradeRestriction) return 'The complaint’s with the households now. Read the notice board to see what’s recorded and whether there’s restitution you can make.';
      if (actor.condition === 'On the notice watch') return 'The board’s clear of that complaint. I’ll finish this round, then the lane can go back to its ordinary watch.';
      if (/missing loaf/i.test(actor.activity)) return 'Someone lifted an oat loaf off Nella’s counter after dark. Hungry hands, likely, but I still walk the lane at dawn.';
      if (hour >= 18 || hour < 6) return 'Keep near the lanterns after dusk. The ferry road’s calm enough, though the old river sheds draw strays.';
      if (bell) return 'Bridge is sound and the bell’s rung. That’ll ease tempers on both banks before sundown.';
      return 'Westbank households rotate the watch. Keep the walking lane clear and settle what you owe at the board.';
    case 'child':
      if (actor.carry === 'bread') return 'I got the house loaf! Don’t bump my elbow. I might drop the crust.';
      if (/skipping/i.test(actor.activity)) return 'Seven dry stones in a row without touching mud! Bet the ferryman couldn’t do that in his big boots.';
      if (/sweeping/i.test(actor.activity)) return 'Ash goes in the garden bucket, never on the road. Aunt says if I save forty pennies I can rent half an oven.';
      return 'I’m counting sacks for the grain carters. One wheel’s stuck deep, though—they’ll need real stone chocks.';
    case 'herbalist':
      if (actor.condition === 'Feverish') return 'Just a river chill. Stay back a pace so you don’t take it with you. Mint leaves are drying on the rack if you need them.';
      if (actor.carry === 'herbs') return 'Picked before the sun boiled the dew off. Two bundles for Nella, and one kept back for whoever can’t pay.';
      return 'The bank plots look wild, I know, but every tuft earns its dirt. Mix river herbs with Siva’s cloth if the road cuts you.';
    case 'wayfarer':
      if (life?.ruthLoafFromTraveler && !/sleeping/i.test(actor.activity))
        return 'Thank you for the loaf. I can stay by the fire and finish this basket now.';
      if (/sleeping/i.test(actor.activity)) return 'Mmm… keep the fire banked, will you? River damp gets right through a blanket.';
      if (actor.condition === 'Relieved') return 'Merrit’s loaf was still warm in the cloth. Doesn’t fix the roof the flood took, but it gets a body through the afternoon.';
      if (actor.condition === 'Hungry') return 'I came away without a loaf. I’ll mend two baskets by the fire and try again tomorrow.';
      if (bell) return 'If the grain teams are rolling again, they’ll need hands to unload sacks at Rillford. Best news all week.';
      return 'Lost my room when the creek rose. I mend willow baskets for copper—and I keep the carters’ fire alive while they wait.';
    case 'weaver':
      if (actor.carry === 'cloth') return 'Fresh off the reed—tight weave, madder-dyed border. Nella trades fair, and she never asks for a debt bond.';
      if (actor.carry === 'rabbit') return 'Cloth for a stew-pot rabbit. My cousin spent four years paying off a salt-town bond—we trade straight or not at all.';
      return 'Every treadle creaks in wet weather, and Idris wants rent on the third day sharp. Still better than an estate loom.';
    case 'landlord':
      if (/rent/i.test(actor.activity)) return 'Two pennies on the third day, posted plain on the board where any tenant can read it. Fair terms keep roofs watertight.';
      if (bell) return 'Now the crossing’s open, maybe the timber wagons will finally bring dry cedar for that cottage step.';
      return 'Hold the kiln and three rooms in trust for my kin. Good timber, honest ink—no hidden fees under my eaves.';
    case 'pilgrim':
      if (actor.x > 8) return 'I prayed to cross before dusk, and the bell answered. Rillford’s wells will hear the Open Wells oath before nightfall.';
      if (/vigil/i.test(actor.activity)) return 'Nera remembers every ford kept open without a toll. Stand quiet a moment—Mira’s lantern makes the stone feel warm.';
      if (actor.condition === 'Troubled') return 'That road hawker took a penny for a ferry fee nobody wrote down. Still, cheaper than turning back hungry.';
      return built
        ? 'The planks hold! Once I finish my vows at the Threefold stone, I’ll take the east road toward Rillford.'
        : 'Walking the Open Wells route. A washed-out span slows the boots, not the vow.';
    case 'priest':
      if (actor.condition === 'In mourning')
        return 'I read the name on the board this morning. If you knew them, stay a moment and remember them with me.';
      if (hour >= 19 || hour < 6) return 'Night taper’s lit for anyone still on the bank. Nera watches the ford, Brann minds the hearth, and the Witness keeps the names.';
      if (/sick/i.test(actor.activity)) return 'Checking on Anwen and the riverside houses. The offering basin feeds the living before a priest touches a spoon.';
      return 'Step onto the flagstones if you carry a debt or a wound. The Threefold stone answers deeds sooner than speeches.';
    case 'runner':
      return 'Charter copies pinned straight where the carters can read them. Once you’ve walked out from under a debt bond, you keep your ink dry.';
    case 'hawker':
      return 'Rain by Thursday, high water by Saturday—tell your friends! And if anyone mentions a road fee, you misheard me.';
    case 'doomsayer':
      return bell
        ? 'Ring the bell all you like—the river keeps a longer ledger than any reeve! Still… I’m glad the grain carts made it.'
        : 'Mark the waterline on the old post! The flood took the span once, and the hills haven’t finished thawing.';
    case 'prowler':
      return 'Easy now—just checking if the baker left crusts behind the boards. Nobody’s getting hurt over stale oats.';
    case 'bandit':
      return 'Mind your own road, traveler. The toll post up the ridge isn’t your concern.';
    default:
      return actor.background || actor.activity || '';
  }
}

// Short, human two-beat exchanges heard when stationary neighbors share a village station.
export function neighborExchange(a, b, life, state = {}) {
  const pair = [a.id, b.id].sort().join('+');
  if (atBellNight(a) || atBellNight(b)) {
    if (atBellNight(a) && atBellNight(b) && pair === 'baker+child') {
      const [baker, child] = a.id === 'baker' ? [a, b] : [b, a];
      return [[baker, 'You’ve got the whole list, Pip. Take your time.'],
        [child, 'I left a line at the bottom. We don’t know everyone’s name yet.']];
    }
    return null;
  }
  const bell = !!state.bell;
  const resident = id => a.id === id ? a : b;
  if (a.id === 'trader' || b.id === 'trader') {
    if (!life?.marketOpen || life.vendorAtCounter === false) return null;
    const visitor = a.id === 'trader' ? b : a;
    const recent = (kind, good) => life.events?.findLast(event => event.actor === visitor.id &&
      event.kind === kind && event.good === good && event.hour <= life.hours && life.hours - event.hour < .2);
    const accepted = visitor.id === 'weaver' && recent('purchase', 'rabbit');
    let words;
    switch (visitor.id) {
      case 'baker':
        words = recent('delivery', 'bread')
          ? ['Mind the top loaf, Nella. It’s still hot.', 'I’ll lay it flat. Save me a corner of the cloth for the next batch.']
          : ['How’s the bread holding up this morning?', 'I’ll tell you before the tray’s bare. The wood bin’s the worry.'];
        break;
      case 'hunter':
        words = recent('delivery', 'rabbit')
          ? ['That’s the last of today’s catch, Nella.', 'I’ll hang them in the shade. Your pennies are in the tin.']
          : visitor.carry === 'rabbit'
            ? ['I can hold these a little longer.', 'Wait till the space beside the hooks clears, Sorel.']
            : null;
        break;
      case 'herbalist':
        words = recent('delivery', 'herbs')
          ? ['The mint’s tied apart from the yarrow.', 'Good. Last time I took the yarrow home by mistake.']
          : null;
        break;
      case 'weaver':
        words = accepted
          ? ['That’ll make stew enough for both of us.', 'Wrap it in this, Siva. It’s a long walk to the loom.']
          : visitor.carry === 'cloth'
            ? ['Can you take a bolt in exchange for supper?', 'Let me check what’s left on the hook first.']
            : null;
        break;
      case 'pilgrim':
        words = recent('purchase', 'bread')
          ? ['Thank you. I’ll eat it at the shrine.', bell ? 'Safe crossing over the new planks, Tavian.' : 'Mind the mud by the shrine grove, friend.']
          : ['Have you a loaf for the road?', 'Let me see what’s left on the tray.'];
        break;
      case 'child':
        words = recent('purchase', 'bread')
          ? ['I’ve got the house loaf!', 'Don’t eat the crust before you clear the lane, Pip.']
          : ['Merrit sent me to ask about the house loaf.', 'Wait here a moment, Pip.'];
        break;
      case 'wayfarer':
        words = recent('gift', 'bread')
          ? ['I’ll bring the linen back, Nella. Thank you.', 'Take your time, Ruth. The cloth can wait.']
          : life.commonLoafReserved
            ? ['Merrit said there might be a spare loaf?', 'On the linen. Wait here and I’ll pass it over.']
            : ['Did Merrit have a loaf to spare today?', 'There’s nothing set aside, Ruth. Try the oven again tomorrow.'];
        break;
      default:
        return null;
    }
    return words ? [[visitor, words[0]], [resident('trader'), words[1]]] : null;
  }
  if (pair === 'baker+landlord' && !life?.events?.some(event =>
    event.actor === 'landlord' && event.kind === 'rent' && event.hour <= life.hours &&
    Math.floor(event.hour / 24) === Math.floor(life.hours / 24))) return null;
  if (pair === 'hunter+wayfarer' && !/fire|hearth/i.test(resident('hunter').activity ?? '')) return null;
  const exchanges = {
    'baker+landlord': [
      [a.id === 'landlord' ? a : b, 'Flue’s drawing clean today, Merrit. Lease tally’s up to date.'],
      [a.id === 'baker' ? a : b, 'Two pennies on the stone, Idris. Now let me turn the dough.'],
    ],
    'baker+child': [
      [a.id === 'baker' ? a : b, 'Sweep the cold ash into Anwen’s pail, Pip—not my boots.'],
      [a.id === 'child' ? a : b, 'Your boots were already flour-white, Merrit!'],
    ],
    'pilgrim+priest': [
      [a.id === 'pilgrim' ? a : b, 'The stone feels steadier here under the trees, Mira.'],
      [a.id === 'priest' ? a : b, 'Quiet ground holds a vow better than market noise.'],
    ],
    'hunter+wayfarer': [
      [a.id === 'hunter' ? a : b, 'Good fire tonight, Ruth. Wind’s turning off the water.'],
      [a.id === 'wayfarer' ? a : b, 'Pull up the log, Sorel. Plenty of heat for two.'],
    ],
  };
  return exchanges[pair] ?? null;
}
