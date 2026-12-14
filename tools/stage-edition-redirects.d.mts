export interface EditionRedirect {
  from: string;
  to: string;
  label: string;
}

export const EDITION_REDIRECTS: readonly EditionRedirect[];
export function redirectHtml(to: string, label: string): string;
export function stageEditionRedirects(distDir: string): string[];
export function stageEditionVersions(distDir: string): number;
