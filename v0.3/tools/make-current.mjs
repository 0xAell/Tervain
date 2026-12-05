// An original stereo loop of sheltered water. Render with node tools/make-current.mjs.
import { spawnSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const rate = 24000,
  seconds = 24,
  overlap = 2,
  n = rate * seconds,
  fade = rate * overlap;
const waves = [];
for (let channel = 0; channel < 2; channel++) {
  let seed = channel ? 102875 : 735443,
    low = 0,
    mid = 0,
    slow = 0;
  const samples = new Float32Array(n + fade);
  const pole = (hz) => 1 - Math.exp((-2 * Math.PI * hz) / rate);
  const a = pole(690),
    b = pole(76),
    c = pole(15);
  for (let i = 0; i < samples.length; i++) {
    const t = i / rate,
      phase = (2 * Math.PI * t) / seconds;
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    const noise = seed / 2147483648 - 1;
    mid += a * (noise - mid);
    low += b * (mid - low);
    slow += c * (low - slow);
    const lap = 0.5 + 0.5 * Math.cos(phase * 7 + 0.62 * Math.sin(phase * 3 + channel * 0.31));
    const far = 0.5 + 0.5 * Math.sin(phase * 3 + channel * 0.69);
    samples[i] = (low - slow) * (0.26 + 0.17 * far) + (mid - low) * (0.12 + 0.22 * lap * lap);
  }
  for (let i = 0; i < fade; i++) {
    const u = 0.5 - 0.5 * Math.cos((Math.PI * i) / fade);
    samples[i] =
      samples[n + i] * Math.cos((u * Math.PI) / 2) + samples[i] * Math.sin((u * Math.PI) / 2);
  }
  waves.push(samples);
}
const pcm = Buffer.alloc(n * 4);
for (let i = 0; i < n; i++)
  for (let ch = 0; ch < 2; ch++) pcm.writeInt16LE(Math.round(waves[ch][i] * 32767), 4 * i + 2 * ch);
const dir = fileURLToPath(new URL('../public/audio/', import.meta.url));
mkdirSync(dir, { recursive: true });
const render = spawnSync(
  'ffmpeg',
  [
    '-hide_banner',
    '-loglevel',
    'error',
    '-y',
    '-f',
    's16le',
    '-ar',
    String(rate),
    '-ac',
    '2',
    '-i',
    'pipe:',
    '-c:a',
    'aac',
    '-b:a',
    '88k',
    '-movflags',
    '+faststart',
    dir + 'ferry-current.m4a',
  ],
  { input: pcm },
);
if (render.error || render.status !== 0)
  throw Error(render.stderr.toString() || render.error?.message);
