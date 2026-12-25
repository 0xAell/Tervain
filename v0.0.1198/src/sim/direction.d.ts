// Read-only asset studio boundary for takes exported by the game.
export function readTake(text: string, actors: string[]): {
  format: 'tidebound.take/1';
  title: string;
  cues: {
    actor: string;
    line: string;
    seconds: number;
    brows: number;
    eyes: number;
    jaw: number;
  }[];
};
