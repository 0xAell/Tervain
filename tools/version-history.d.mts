interface Revision {
  sha: string;
  parents: string[];
}

export function chronology(commits: Revision[], spine: string[]): {
  numbers: Map<string, number>;
  base: Map<string, number>;
  integrated: Map<string, number>;
};

interface Experiment {
  sha: string;
  date: string;
  version: string;
  branches: string[];
  integrated?: string | null;
}

export function stageExperiments(
  archive: Experiment[],
  graph: ReturnType<typeof chronology> & {
    commits: (Revision & { date: string; summary: string; pr: number | null })[];
  },
  refs: ReadonlyMap<string, string>,
): Experiment[];

export function stageMilestones<T extends { sha: string; version: string; tags: string[] }>(
  builds: T[],
  tagLines: string[],
  heading: (id: string) => string | undefined,
): (T & { releaseTitle?: string })[];

export function validate(ledger: unknown, experiments: unknown): void;
export function tableText(value: string): string;
