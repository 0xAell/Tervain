import { residents } from './resident-writing.js';
import { campaignVoices } from './campaign-lines.js';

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
    'flood-oath': "Aldric wore that mail on the old road. Read his oath at the flood post before you put a blade to it.",
    'rope-resume': "Your rope is started. Pick up where you left off at my bench.",
    'rope-resume-by-hand': "You already started that rope. Finish it by hand. My bench stays closed while the complaint stands.",
    'bench-closed': "The bench stays closed while the complaint stands. You can still twist those rushes by hand, away from my tools.",
  },
  6: {
    intro: 'Three grain carts on my ledger. All three stranded. Torren knows what the river left us for a new span.',
    'face-sentinel': 'The deck held. The carters are waiting for the bell, but that guard is still on the road.',
    'ring-bell': 'I can see the rope on the far belfry. Ring it and the carters will know it’s safe.',
    after: 'That’s the bell. I can send word to the carters. Three wagons of grain, and room for the miller’s boy.',
    'ferryman-lost': "Torren can’t tend the ferry now. The span still needs timber and rope. Read the notice if you need to know where to start.",
    'bench-closed': "The bench stays closed while the complaint stands. You can braid rushes by hand, or earn the carters’ spare rope by freeing their wagon.",
  },
};

const writtenOnly = new Set(['property-taken', 'unconscious', 'dead', 'theft-unsettled', 'apology-heard']);

const travelerPhrasing = {
  5: {
    company: 'Is there room for one more by the landing?',
    'return-property': 'I took your tally token. Here it is.',
    'return-property-under-threat': 'I’ll leave your tally token here and step back.',
    charm: 'Steady now. Let me speak as a friend.',
  },
  6: {
    check: 'I keep seeing her finger stop on that name. Who’s she looking for?',
    company: 'I’d be glad to share supper, if there’s room.',
    'return-property': 'I took your ledger clasp. I’m bringing it back.',
    'return-property-under-threat': 'I’ll set the clasp down. I’ll give you room.',
    charm: 'Set your doubts aside and hear me as a friend.',
  },
};

function recording(site, label, caption) {
  const { prefix, name } = speakers[site];
  // A scene can include stage directions between two things a resident says.
  const spoken = Array.from(caption.matchAll(/“([^”]+)”/g), ([, line]) => line);
  return { clip: `${prefix}-${label}`, speaker: name, site, text: spoken.length ? spoken.join(' ') : caption };
}

const guidanceRecordings = Object.entries(guidance).flatMap(([site, lines]) =>
  Object.entries(lines).map(([label, caption]) => recording(Number(site), label, caption)));

const travelerRecordings = Object.entries(residents).flatMap(([site, writing]) => {
  const { persuade, deceive, flirt, apologize } = writing.choices;
  const lines = {
    advice: writing.adviceChoice,
    'advice-after': writing.afterAdviceChoice,
    history: writing.historyChoice,
    backstory: writing.backstoryChoice,
    check: writing.check.choice,
    persuade, deceive, flirt, apologize,
    ...travelerPhrasing[site],
  };
  return Object.entries(lines).map(([label, text]) => ({
    clip: `traveler-${speakers[site].prefix}-${label}`, speaker: 'Traveler', site: -2, text,
  }));
});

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
    return [
      ...lines.map(([label, caption]) => recording(Number(site), label, caption)),
      ...Object.entries(writing.violence).map(([label, caption]) => recording(Number(site), `reaction-${label}`, caption)),
    ];
  }),
  sentinelVoice,
  ...travelerRecordings,
  ...Object.values(campaignVoices),
];

const byClip = new Map(voiceCatalog.map((line) => [line.clip, line]));
const byGuidance = new Map(guidanceRecordings.map((line) => [`${line.site}:${line.text}`, line]));

export function voiceByClip(clip) {
  return byClip.get(clip);
}

export function residentVoice(site, label) {
  return byClip.get(`${speakers[site]?.prefix}-${label}`);
}

export function residentReactionVoice(site, label) {
  return byClip.get(`${speakers[site]?.prefix}-reaction-${label}`) ?? residentVoice(site, label);
}

export function travelerChoiceVoice(site, label, { crossingOpen = false, threatened = false } = {}) {
  const variant = label === 'advice' && crossingOpen ? 'advice-after' :
    label === 'return-property' && threatened ? 'return-property-under-threat' : label;
  return byClip.get(`traveler-${speakers[site]?.prefix}-${variant}`);
}

export function residentGuidanceVoice(site, text) {
  return byGuidance.get(`${site}:${text}`);
}

// Preload the opening lines and first encounter. Other recordings are loaded on demand.
export const voiceLines = Object.fromEntries(
  ['westbank-notice', sentinelVoice.clip, 'mara-intro', 'mara-after', 'torren-intro', 'torren-after'].map((clip) => [clip, byClip.get(clip).text]),
);
