// The checked-in history describes the graph as it stood on its capture
// date. Keep the live address book current without rewriting that record.
export const laterEditions = [
  { version: '0.0.1198', name: 'The Tidebound', route: '/Tervain/v0.0.1198/', folder: 'v0.0.1198' },
];

export function editionIndex(ledger) {
  const current = [...ledger.activeEditions];
  for (const edition of laterEditions) {
    const saved = current.find((e) => e.version === edition.version);
    if (!saved) current.push(edition);
    else if (saved.route !== edition.route || saved.folder !== edition.folder || saved.name !== edition.name) {
      throw new Error('Archive and deployment disagree on ' + edition.version);
    }
  }
  return current;
}
