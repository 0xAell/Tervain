import journal from '../public/audio/living-voices.json' with { type: 'json' };

const voices = new Map();
for (const line of journal.recordings) {
  if (!voices.has(line.actor)) voices.set(line.actor, []);
  voices.get(line.actor).push(line);
}

export function livingLine(actor, event, last = '') {
  const lines = voices.get(actor.id === 'runner' ? 'laborer' : actor.id);
  if (!lines?.length) return null;
  const cue = event?.kind === 'delivery' ? 'delivery' : event?.kind === 'purchase' || event?.kind === 'barter' ? 'sale' :
    event?.kind === 'shortage' ? 'shortage' : null;
  if (cue) return lines.find(line => line.cue === cue) ?? lines[0];
  if (actor.id === 'hunter' && actor.carry) return lines.find(line => line.cue === 'delivery') ?? lines[0];
  if (actor.id === 'trader') return lines.find(line => line.cue === 'open') ?? lines[0];
  return lines.find(line => line.clip !== last) ?? lines[0];
}
