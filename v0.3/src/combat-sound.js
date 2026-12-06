const tau = 2 * Math.PI;
const peakLimit = 0.52;

const tone = (at, duration, from, to, gain, rise, overtone = 0.08) =>
  ({ at, duration, from, to, gain, rise, overtone });
const texture = (at, duration, low, high, gain, rise) =>
  ({ at, duration, low, high, gain, rise });

const bladeImpact = (at) => [
  tone(at, 0.19, 143, 81, 0.38, 0.014, 0.16),
  texture(at, 0.13, 150, 960, 0.58, 0.015),
  tone(at + 0.018, 0.18, 518, 442, 0.08, 0.017),
];

const cloth = (at, gain) => texture(at, 0.185, 145, 1040, gain, 0.028);
const grappleCatch = [
  tone(0.065, 0.175, 116, 76, 0.24, 0.02, 0.04), cloth(0.04, 0.62),
];
const effects = new Map([
  ['attack', {
    launch: [texture(0, 0.21, 260, 1320, 0.79, 0.052)],
    impact: bladeImpact(0.108),
    criticalAt: 0.166,
  }],
  ['ally-bow', {
    launch: [cloth(0, .21), tone(.12, .11, 225, 103, .24, .005, .12), texture(.126, .12, 450, 1250, .18, .012)],
    impact: [tone(.40, .085, 150, 76, .30, .008), texture(.40, .08, 180, 820, .27, .009)],
  }],
  ['ally-sling', {
    launch: [cloth(.045, .42), texture(.12, .12, 265, 1150, .29, .013)],
    impact: [tone(.40, .10, 137, 65, .35, .009), texture(.40, .09, 160, 800, .32, .009)],
  }],
  ['opportunity', {
    launch: [
      texture(0, 0.12, 370, 1390, 0.57, 0.028),
      texture(0.044, 0.13, 200, 1070, 0.60, 0.034),
    ],
    impact: bladeImpact(0.108),
    criticalAt: 0.158,
  }],
  ['sacred-flame', {
    launch: [
      texture(0, 0.35, 290, 1240, 0.46, 0.101),
      tone(0.032, 0.32, 380, 497, 0.13, 0.081, 0.21),
      tone(0.115, 0.24, 668, 733, 0.06, 0.052),
    ],
    impact: [
      texture(0.250, 0.30, 180, 1370, 0.79, 0.040),
      tone(0.261, 0.23, 212, 123, 0.28, 0.029, 0.24),
    ],
    criticalAt: 0.287,
  }],
  ['guiding-bolt', {
    launch: [
      texture(0, 0.34, 220, 1470, 0.60, 0.061),
      tone(0.017, 0.36, 215, 382, 0.2, 0.10, 0.18),
      tone(0.082, 0.29, 554, 661, 0.14, 0.053, 0.13),
    ],
    impact: [
      tone(0.331, 0.29, 196, 103, 0.37, 0.019),
      tone(0.342, 0.36, 739, 716, 0.12, 0.042, 0.11),
      texture(0.321, 0.24, 225, 1510, 0.56, 0.029),
    ],
    criticalAt: 0.361,
  }],
  ['cure-wounds', {
    launch: [
      tone(0, 0.44, 292, 294, 0.14, 0.044),
      tone(0.092, 0.43, 366, 370, 0.12, 0.072),
      tone(0.179, 0.46, 439, 440, 0.15, 0.086, 0.12),
      tone(0.242, 0.43, 589, 587, 0.055, 0.13),
      texture(0.015, 0.54, 185, 925, 0.25, 0.14),
    ],
  }],
  ['grapple', { launch: [cloth(0, 0.45)], impact: grappleCatch }],
  ['shove', { launch: [cloth(0, 0.5), cloth(0.05, 0.44)], impact: grappleCatch }],
  ['escape', { launch: [cloth(0, 0.44), cloth(0.07, 0.42)], impact: [cloth(0.12, 0.55)] }],
  ['release', { launch: [cloth(0, 0.49)] }],
]);

export function combatRecording(kind, hit, critical) {
  if (kind === 'attack' || kind === 'opportunity')
    return hit ? (critical ? 'blade-critical' : 'blade-hit') : 'blade-swing';
  if (kind === 'sacred-flame' || kind === 'guiding-bolt') return kind + (hit ? '-hit' : '-miss');
  if (kind === 'grapple' || kind === 'shove') return hit ? 'grapple-hold' : 'grapple-slip';
  if (kind === 'escape') return hit ? 'escape-free' : 'escape-held';
  if (kind === 'release') return 'escape-free';
  return kind === 'cure-wounds' ? kind : undefined;
}

const footfalls = {
  earth: [tone(0, 0.13, 101, 62, 0.26, 0.012), texture(0.013, 0.14, 115, 910, 0.54, 0.029)],
  grass: [tone(0, 0.11, 95, 66, 0.23, 0.012), texture(0.021, 0.144, 380, 1850, 0.48, 0.021)],
  wood: [tone(0, 0.15, 153, 91, 0.28, 0.007), tone(0.007, 0.116, 329, 291, 0.08, 0.012)],
  stone: [tone(0, 0.105, 177, 96, 0.21, 0.006), texture(0.006, 0.112, 380, 1700, 0.49, 0.008)],
};

export const renderFootfall = (material, rate) => renderLayers(footfalls[material] ?? footfalls.earth, rate);

function addLayer(samples, rate, layer, seed) {
  const { at, duration, gain, rise, low, high, from, to, overtone } = layer;
  const start = Math.round(at * rate);
  const length = Math.min(Math.ceil(duration * rate), samples.length - start);
  const filter = (hertz) => 1 - Math.exp(-tau * hertz / rate);
  const lowerCutoff = low ? filter(low) : 0;
  const upperCutoff = high ? filter(high) : 0;
  let phase = 0;
  let lowBand = 0;
  let band = 0;
  let softened = 0;
  for (let i = 0; i < length; i++) {
    const time = i / rate;
    const attack = Math.min(1, time / rise);
    const release = Math.min(1, (duration - time) / (duration - rise));
    const envelope = attack ** 2 * (3 - 2 * attack) * release ** 2;
    let sample;
    if (low) {
      // Roll off both ends of the spectrum before shaping the air or grit.
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      lowBand += lowerCutoff * (white - lowBand);
      band += upperCutoff * (white - lowBand - band);
      softened += upperCutoff * (band - softened);
      sample = softened;
    } else {
      phase += (tau / rate) * (from + (to - from) * (time / duration));
      sample = Math.sin(phase) + overtone * Math.sin(phase * 2.07);
    }
    samples[start + i] += sample * envelope * gain;
  }
}

function renderLayers(layers, rate) {
  const duration = Math.max(...layers.map(({ at, duration }) => at + duration));
  const samples = new Float32Array(Math.ceil(duration * rate) + 1);
  layers.forEach((layer, i) => addLayer(samples, rate, layer, 16453 + i * 7057));

  // Preserve the quieter misses while leaving headroom for ambience and nearby cues.
  let peak = 0;
  for (const sample of samples) peak = Math.max(peak, Math.abs(sample));
  if (peak > peakLimit) {
    const gain = peakLimit / peak;
    for (let i = 0; i < samples.length; i++) samples[i] *= gain;
  }
  return samples;
}

export function renderCombatEffect(kind, hit, critical, rate) {
  const effect = effects.get(kind);
  if (!effect) return null;

  const layers = [...effect.launch];
  if (hit && effect.impact) layers.push(...effect.impact);
  if (hit && critical && effect.criticalAt !== undefined) {
    const at = effect.criticalAt;
    layers.push(
      tone(at, 0.23, 104, 76, 0.23, 0.028),
      tone(at + 0.041, 0.29, 541, 520, 0.17, 0.037, 0.13),
    );
  }
  return renderLayers(layers, rate);
}
