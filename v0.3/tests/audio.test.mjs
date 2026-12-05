import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFile, readdir } from 'node:fs/promises';
import { test } from 'node:test';
import { fieldSfx } from '../src/sfx-manifest.js';
import { voiceCatalog } from '../src/voice-lines.js';

test('each authored voice and effect ships as local audio with matching provenance', async () => {
  const root = new URL('../public/audio/', import.meta.url);
  const ledger = JSON.parse(await readFile(new URL('reed-crossing-provenance.json', root), 'utf8'));
  const expected = [
    ...voiceCatalog.map(({ clip, text }) => [`voices/${clip}.m4a`, text, 'dialogue']),
    ...Object.values(fieldSfx).map(({ file, prompt }) => [`sfx/${file}`, prompt, 'effect']),
  ];
  const authored = new Map(expected.map(([file, line, kind]) => [file, { line, kind }]));
  assert.equal(authored.size, expected.length, 'Audio IDs must be unique');
  assert.deepEqual(ledger.recordings.map(({ file }) => file).sort(), [...authored.keys()].sort());
  const supplied = (await Promise.all(['sfx', 'voices'].map(async (directory) =>
    (await readdir(new URL(directory + '/', root))).map((name) => directory + '/' + name)))).flat().sort();
  assert.deepEqual(supplied, [...authored.keys()].sort());

  for (const recording of ledger.recordings) {
    const { file, kind, text, prompt, durationSeconds, releaseSha256, sourceSha256 } = recording;
    assert.deepEqual({ line: text ?? prompt, kind }, authored.get(file), file);
    assert.match(sourceSha256, /^[a-f0-9]{64}$/);
    assert.ok(durationSeconds > 0.08 && durationSeconds < (kind === 'effect' ? 3 : 16), file);
    const bytes = await readFile(new URL(file, root));
    assert.equal(bytes.toString('ascii', 4, 8), 'ftyp', file);
    assert.equal(createHash('sha256').update(bytes).digest('hex'), releaseSha256, file);
  }
});
