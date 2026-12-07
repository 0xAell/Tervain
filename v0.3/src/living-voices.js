import journal from '../public/audio/living-voices.json' with { type: 'json' };

const voices = new Map();
for (const line of journal.recordings) {
  if (!voices.has(line.actor)) voices.set(line.actor, []);
  voices.get(line.actor).push(line);
}

export function livingLine(actor, event, last = '', life) {
  if (life?.supporter?.id === actor.id || actor.condition === 'In mourning') return null;
  const lines = voices.get(actor.id === 'runner' ? 'laborer' : actor.id);
  if (!lines?.length || !actor.visible || /sleeping|resting beside the garden|Bell Night/i.test(actor.activity)) return null;
  const take = cue => lines.find(line => line.cue === cue) ?? null;
  if (event) {
    if (actor.id === 'trader' && event.good && ['purchase', 'barter'].includes(event.kind)) return take('sale');
    if (event.kind !== 'delivery' || event.actor !== actor.id) return null;
    if (actor.id === 'baker' && event.good === 'bread') return take('delivery');
    if (actor.id === 'hunter' && event.good === 'rabbit') return take(event.quantity === 4 ? 'delivery' : 'return');
    return null;
  }
  if (actor.id === 'trader') {
    if (!life?.marketOpen || life.vendorAtCounter === false || life.tradeRestriction) return null;
    if (life.goods.some(good => good.id === 'bread' && good.stock > 0)) return take('open');
    const missedBake = life.events.some(action => action.kind === 'bake-skipped' && Math.floor(action.hour / 24) === life.day - 1);
    return life.grain === 0 && missedBake ? take('shortage') : null;
  }
  // Specific changes in a resident’s day need their contextual reply, not a generic take.
  if ((actor.id === 'wayfarer' && ['Relieved', 'Hungry'].includes(actor.condition)) ||
      (actor.id === 'child' && actor.carry === 'bread') ||
      (actor.id === 'herbalist' && actor.condition === 'Feverish') ||
      (actor.id === 'pilgrim' && actor.condition === 'Troubled') ||
      (actor.id === 'hunter' && /fire|wagon/i.test(actor.activity))) return null;
  if (actor.id === 'hunter') return take(actor.carry === 'rabbit' && actor.carryCount === 4 ? 'delivery' : 'return');
  if (actor.id === 'baker') return actor.carry === 'bread' ? take('delivery') : null;
  if (actor.id === 'pilgrim' && !actor.activity.startsWith('Coming down the west road')) return null;
  if (actor.id === 'guard' && (life?.hour >= 17 || life?.hour < 6)) return null;
  if (actor.id === 'weaver' && actor.carry !== 'cloth') return null;
  return lines.find(line => line.clip !== last) ?? lines[0];
}
