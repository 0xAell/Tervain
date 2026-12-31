import { handoff, type Channel, type FacePreview } from './face';
import type { MeasuredAssetStats } from './types';
import { reading } from './reading';
import { readTrail } from '../../v0.0.1198/src/sim/trail.js';
import { readTake } from '../../v0.0.1198/src/sim/direction.js';
import world from '../../v0.0.1198/src/data/world.json';
import sample from '../../v0.0.1198/src/data/last-turn.json';

const cast = world.npcs.map((n) => n.id);
const labels = { brows: 'Brow lift', eyes: 'Eyes open', jaw: 'Jaw opening' };

export function facePanel(
  root: HTMLElement,
  preview: FacePreview,
  stats: MeasuredAssetStats,
  resident: boolean,
  clips: number
): void {
  root.replaceChildren();
  const add = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string, css = '') => {
    const el = document.createElement(tag);
    el.textContent = text;
    if (css) el.className = css;
    root.append(el);
    return el;
  };
  const supported = preview.available;
  const check = handoff(stats, supported, resident, clips);
  add('h3', 'Rig check');
  add('p', check.body, 'micro-note');
  add('p', check.face, 'micro-note');
  const download = add('button', 'Save rig check', 'action-btn full');
  download.type = 'button';
  const saveJson = (value: unknown, filename: string) => {
    const a = document.createElement('a');
    const blob = new Blob([JSON.stringify(value) + '\n'], { type: 'application/json' });
    a.href = URL.createObjectURL(blob);
    a.download = filename;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  download.onclick = () => saveJson(check, 'rig-check.json');
  if (!supported.length) return;
  add('h3', 'Read a line');
  const pick = add('select', '', 'face-select');
  pick.setAttribute('aria-label', 'Scene shot');
  const line = add('p', '', 'micro-note');
  line.setAttribute('aria-live', 'polite');
  const controls = new Map<Channel, HTMLInputElement>();
  for (const key of supported) {
    const [min, max] = key === 'brows' ? preview.browRange : ([0, 1] as const);
    const label = add('label', labels[key], 'form-row');
    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min, max, step: 0.01, value: key === 'eyes' ? 1 : 0 });
    input.setAttribute('aria-label', labels[key]);
    controls.set(key, input);
    label.append(input);
  }
  const pose = reading(root, preview, controls, (keys) => saveJson(keys, 'face-keys.json'));
  function install(take: ReturnType<typeof readTake>) {
    pick.replaceChildren(new Option('Use animated weights', ''));
    for (const [index, cue] of take.cues.entries()) {
      pick.add(
        new Option(
          index + 1 + ' · ' + (world.npcs.find((n) => n.id === cue.actor)?.name ?? cue.actor),
          String(index)
        )
      );
    }
    const apply = () => {
      const cue = pick.value === '' ? null : take.cues[Number(pick.value)];
      for (const [key, input] of controls) {
        input.value = String(cue ? cue[key] : key === 'eyes' ? 1 : 0);
      }
      pose(cue ?? null);
      line.textContent = cue ? cue.line : take.title + ' · Choose a shot for a still pose.';
    };
    pick.onchange = apply;
    apply();
  }
  install(readTake(JSON.stringify(sample), cast));
  const open = add('button', 'Open take or route', 'action-btn full');
  open.type = 'button';
  const picker = add('input', '');
  Object.assign(picker, { type: 'file', accept: '.json,application/json', hidden: true });
  open.onclick = () => picker.click();
  picker.onchange = async () => {
    const file = picker.files?.[0];
    if (!file) return;
    try {
      if (file.size > 65536) throw Error('Choose a take up to 64 KiB.');
      const { take } = readTrail(await file.text(), cast);
      if (root.contains(picker)) install(take);
    } catch (err) {
      line.textContent = err instanceof Error ? err.message : 'Could not read this file.';
    } finally {
      picker.value = '';
    }
  };
}
