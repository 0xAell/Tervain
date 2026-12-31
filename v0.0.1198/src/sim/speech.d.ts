// Read-only view used by the model inspector. Timing data has no game hooks.
import type { readTake } from './direction.js';
type Line = ReturnType<typeof readTake>['cues'][number];
type Timeline = { readonly seconds: number; readonly beats: readonly object[] };
export function scoreLine(cue: Line): Timeline;
export function phraseAt(track: Timeline, time: number): Pick<Line, 'jaw' | 'eyes' | 'brows'> & { beat: number };
export function lineKeys(track: Timeline): {
  format: 'tervain.face/1';
  fps: 24;
  frames: [number, number, number][];
};
