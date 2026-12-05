import { residents } from './resident-writing.js';

const speakers = {
  5: { prefix: 'torren', name: 'Torren' },
  6: { prefix: 'mara', name: 'Mara Venn' },
};

// These lines are supplied by Journey.BeginSite as the crossing progresses.
const guidance = {
  5: {
    intro: 'There’s sound timber on the track behind my house.',
    'find-rushes': 'Cut the rushes south of my boat. The flood spared a good stand.',
    'braid-rope': 'My bench is by the house. Twist those rushes tight.',
    'repair-span': 'Good rope. Lash the timbers to the posts on this bank.',
    'face-sentinel': 'Watch your footing near the sentinel. Move in, strike, and keep enough movement to choose your ground.',
    'ring-bell': 'Give the bell a pull. They’re waiting for us upriver.',
    after: 'Hear that? The grain carts can cross before sundown.',
  },
  6: {
    intro: 'Three grain carts on my ledger. All three stranded. Torren knows what the river left us for a new span.',
    'face-sentinel': 'The deck held. The carters are waiting for the bell, but that guard is still on the road.',
    'ring-bell': 'I can see the rope on the far belfry. Ring it and the carters will know it’s safe.',
    after: 'That’s the bell. I can send word to the carters. Three wagons of grain, and room for the miller’s boy.',
  },
};

const writtenOnly = new Set(['property-taken', 'unconscious', 'dead']);

function recording(site, label, caption) {
  const { prefix, name } = speakers[site];
  // A scene can include stage directions between two things a resident says.
  const spoken = Array.from(caption.matchAll(/“([^”]+)”/g), ([, line]) => line);
  return { clip: `${prefix}-${label}`, speaker: name, site, text: spoken.length ? spoken.join(' ') : caption };
}

const guidanceRecordings = Object.entries(guidance).flatMap(([site, lines]) =>
  Object.entries(lines).map(([label, caption]) => recording(Number(site), label, caption)));

export const sentinelVoice = {
  clip: 'sentinel-initiative',
  speaker: 'Barrow sentinel',
  site: -1,
  text: 'Hold there. No cart crosses until the flood bell.',
};

export const voiceCatalog = [
  ...guidanceRecordings,
  ...Object.entries(residents).flatMap(([site, writing]) => {
    const lines = [
      ['history', writing.history],
      ['backstory', writing.backstory],
      ['hostile', writing.hostile],
      ['check-success', writing.check.success],
      ['check-failure', writing.check.failure],
      ...Object.entries(writing.responses).filter(([label]) => !writtenOnly.has(label)),
    ];
    return lines.map(([label, caption]) => recording(Number(site), label, caption));
  }),
  sentinelVoice,
];

const byClip = new Map(voiceCatalog.map((line) => [line.clip, line]));
const byGuidance = new Map(guidanceRecordings.map((line) => [`${line.site}:${line.text}`, line]));

export function residentVoice(site, label) {
  return byClip.get(`${speakers[site]?.prefix}-${label}`);
}

export function residentGuidanceVoice(site, text) {
  return byGuidance.get(`${site}:${text}`);
}

// Preload common greetings. Conversation-specific recordings are loaded on demand.
export const voiceLines = Object.fromEntries(
  ['mara-intro', 'mara-after', 'torren-intro', 'torren-after'].map((clip) => [clip, byClip.get(clip).text]),
);
