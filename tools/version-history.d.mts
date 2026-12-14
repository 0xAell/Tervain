interface Revision {
  sha: string;
  parents: string[];
}

export function chronology(commits: Revision[], spine: string[]): {
  numbers: Map<string, number>;
  base: Map<string, number>;
  integrated: Map<string, number>;
};

export function validate(ledger: unknown, experiments: unknown): void;
export function tableText(value: string): string;
