import type { readTake } from './direction.js';
export function readTrail(
  text: string,
  actors: string[]
): {
  format: 'tidebound.trail/1';
  take: ReturnType<typeof readTake>;
  steps: { approach: number; choices: { label: string; to: number }[] }[];
};
