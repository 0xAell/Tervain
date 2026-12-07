import journal from '../public/audio/living-voices.json' with { type: 'json' };

const voices = new Map();
for (const line of journal.recordings) {
  if (!voices.has(line.actor)) voices.set(line.actor, []);
  voices.get(line.actor).push(line);
}

export function livingExchangeLine(id, text) {
  return voices.get(id)?.find(line => line.exchange && line.text === text) ?? null;
}

export function livingCaptionMs(text, recording) {
  // Playback may begin up to 1.5 seconds after the line is requested.
  return Math.max(3400, Math.min(12000, recording
    ? (recording.durationSeconds + 2.1) * 1000
    : text.length * (1000 / 18)));
}

function contextualCue(actor, life) {
  switch (actor.id) {
    case 'trader':
      return life?.tradeRestriction ? 'trade-held' : life?.marketOpen && life.vendorAtCounter === false ? 'setting-up' : null;
    case 'wayfarer':
      if (life?.ruthLoafFromTraveler) return 'traveler-loaf';
      return actor.condition === 'Relieved' ? 'loaf-received' : actor.condition === 'Hungry' ? 'loaf-missed' : null;
    case 'guard':
      if (life?.tradeRestriction) return 'complaint-open';
      if (actor.condition === 'On the notice watch') return 'watch-finishing';
      if (/missing loaf/i.test(actor.activity)) return 'loaf-investigation';
      return null;
    case 'child':
      return actor.carry === 'bread' ? 'house-loaf' : null;
    case 'herbalist':
      return actor.condition === 'Feverish' ? 'fever' : null;
    case 'pilgrim':
      return actor.condition === 'Troubled' ? 'false-toll' : null;
    case 'hunter':
      return /fire|wagon/i.test(actor.activity) ? 'hearth' : null;
    default:
      return null;
  }
}

export function livingLine(actor, event, last = '', life, prompted = false) {
  if (life?.supporter?.id === actor.id || actor.condition === 'In mourning' || actor.unsoldCargo) return null;
  const lines = voices.get(actor.id === 'runner' ? 'laborer' : actor.id);
  if (!lines?.length || !actor.visible || /sleeping|Bell Night/i.test(actor.activity)) return null;
  const take = cue => lines.find(line => line.cue === cue) ?? null;
  if (event) {
    if (actor.id === 'trader' && event.good && ['purchase', 'barter'].includes(event.kind)) return take('sale');
    if (event.kind !== 'delivery' || event.actor !== actor.id) return null;
    if (actor.id === 'baker' && event.good === 'bread') return take('delivery');
    if (actor.id === 'hunter' && event.good === 'rabbit') return take(event.quantity === 4 ? 'delivery' : 'return');
    return null;
  }
  const cue = contextualCue(actor, life);
  if (cue) return prompted ? take(cue) : null;
  if (/resting beside the garden/i.test(actor.activity)) return null;
  if (actor.id === 'trader') {
    if (!life?.marketOpen) return null;
    if (life.goods.some(good => good.id === 'bread' && good.stock > 0)) return take('open');
    const missedBake = life.events.some(action => action.kind === 'bake-skipped' && Math.floor(action.hour / 24) === life.day - 1);
    return life.grain === 0 && missedBake ? take('shortage') : null;
  }
  if (actor.id === 'hunter') return take(actor.carry === 'rabbit' && actor.carryCount === 4 ? 'delivery' : 'return');
  if (actor.id === 'baker') return actor.carry === 'bread' ? take('delivery') : null;
  if (actor.id === 'pilgrim' && !actor.activity.startsWith('Coming down the west road')) return null;
  if (actor.id === 'guard' && (life?.hour >= 17 || life?.hour < 6)) return null;
  if (actor.id === 'weaver' && actor.carry !== 'cloth') return null;
  return lines.find(line => !line.contextual && line.clip !== last) ?? lines.find(line => !line.contextual) ?? null;
}
