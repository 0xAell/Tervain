import assert from 'node:assert/strict';
import { test } from 'node:test';
import { portraitMoodFromState, portraitSvg, resolvePortraitKey } from '../src/portraits.js';

test('portraits resolve distinct cast keys and valid SVG medallions across moods', () => {
  const names = [
    ['Traveler', 'traveler'],
    ['Torren the ferryman', 'torren'],
    ['Mara Venn', 'mara'],
    ['Sir Aldric Fen', 'aldric'],
    ['Nella Flint', 'nella'],
    ['Merrit of the Ash Oven', 'merrit'],
    ['Sorel Ash', 'sorel'],
    ['Ossa Fen', 'ossa'],
    ['Anwen Reed', 'anwen'],
    ['Ruth Vale', 'ruth'],
    ['Tavian', 'tavian'],
    ['Mira Lowstep', 'mira'],
    ['Pip', 'pip'],
    ['Siva Knot', 'siva'],
    ['Idris Kettle', 'idris'],
  ];
  for (const [name, expected] of names) {
    assert.equal(resolvePortraitKey(name), expected);
    const svg = portraitSvg(name, 'neutral');
    assert.ok(svg.startsWith('<svg ') && svg.endsWith('</svg>'), `${name} produces valid SVG`);
  }
  const neutral = portraitSvg('Mara Venn', 'neutral');
  const warm = portraitSvg('Mara Venn', 'warm');
  const hostile = portraitSvg('Mara Venn', 'hostile');
  assert.notEqual(neutral, warm);
  assert.notEqual(warm, hostile);
});

test('portraitMoodFromState maps resident social states accurately', () => {
  assert.equal(portraitMoodFromState(null), 'neutral');
  assert.equal(portraitMoodFromState({ disposition: 'hostile' }), 'hostile');
  assert.equal(portraitMoodFromState({ violenceMemory: 'assault' }), 'worried');
  assert.equal(portraitMoodFromState({ trust: 2 }), 'warm');
  assert.equal(portraitMoodFromState({ trust: -1 }), 'stern');
  assert.equal(portraitMoodFromState({ trust: -1, charmed: true }), 'warm');
});
