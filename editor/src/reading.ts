// Preview only. Keep the finite sequence separate from the model's own clips.
// The same quantized samples go to Blender and to the one-frame GLB override.
import { lineKeys, scoreLine } from '../../v0.0.1198/src/sim/speech.js';
import type { readTake } from '../../v0.0.1198/src/sim/direction.js';
import type { Channel, FacePreview } from './face';

type Cue = ReturnType<typeof readTake>['cues'][number];
type Keys = ReturnType<typeof lineKeys>;

export function reading(
  root: HTMLElement,
  preview: FacePreview,
  controls: Map<Channel, HTMLInputElement>,
  download: (value: Keys) => void
): (value: Cue | null) => void {
  const section = document.createElement('section');
  section.className = 'face-reading';
  section.hidden = true;
  root.append(section);
  const time = document.createElement('span');
  const cursor = document.createElement('input');
  Object.assign(cursor, { type: 'range', min: '0', step: '1', value: '0' });
  cursor.setAttribute('aria-label', 'Line frame');
  const button = (name: string) => {
    const element = document.createElement('button');
    element.type = 'button';
    element.textContent = name;
    element.className = 'action-btn';
    return element;
  };
  const play = button('Play line');
  play.classList.add('accent');
  const reset = button('Still pose');
  const save = button('Save face keys');
  const row = document.createElement('div');
  row.append(play, reset, time);
  section.append(row, cursor, save);
  const note = document.createElement('p');
  note.textContent = 'Silent · 24 fps. Sliders set the expression. Save the timed weights for Blender.';
  note.className = 'micro-note';
  section.append(note);
  let cue: Cue | null = null;
  let data: Keys | null = null;
  let request: number | null = null;
  let start = 0;
  const pose = () => {
    if (!cue) return;
    const values = { ...cue };
    for (const [key, input] of controls) values[key] = input.valueAsNumber;
    return values;
  };
  const stop = () => {
    if (request !== null) cancelAnimationFrame(request);
    request = null;
    play.textContent = 'Play line';
  };
  const still = () => {
    stop();
    preview.clear();
    const values = pose();
    if (!values) return;
    for (const key of controls.keys()) preview.set(key, values[key]);
    cursor.value = '0';
    time.textContent = values.seconds.toFixed(1) + ' s';
    data = lineKeys(scoreLine(values));
    cursor.max = String(data.frames.length - 1);
  };
  const show = (i: number) => {
    if (!data) return;
    const [brows, eyes, jaw] = data.frames[i]!;
    const sample = { brows, eyes, jaw };
    for (const key of controls.keys()) preview.set(key, sample[key] / 10000);
    time.textContent = i + 1 + ' / ' + data.frames.length;
    cursor.value = String(i);
  };
  const tick = (now: number) => {
    if (!data || !cursor.isConnected || document.hidden) return stop();
    const index = Math.min(data.frames.length - 1, Math.floor((Math.max(0, now - start) * data.fps) / 1000));
    show(index);
    if (index === data.frames.length - 1) return stop();
    request = requestAnimationFrame(tick);
  };
  play.onclick = () => {
    if (!data) return;
    if (request !== null) return stop();
    const frame = cursor.valueAsNumber === data.frames.length - 1 ? 0 : cursor.valueAsNumber;
    show(frame);
    start = performance.now() - (1000 * frame) / data.fps;
    play.textContent = 'Pause';
    request = requestAnimationFrame(tick);
  };
  cursor.oninput = () => {
    stop();
    show(cursor.valueAsNumber);
  };
  save.onclick = () => {
    if (data) download(data);
  };
  reset.onclick = still;
  for (const [key, input] of controls)
    input.oninput = () => {
      if (cue) still();
      else preview.set(key, input.valueAsNumber);
    };
  return (next) => {
    stop();
    data = null;
    cue = next;
    section.hidden = !next;
    still();
  };
}
