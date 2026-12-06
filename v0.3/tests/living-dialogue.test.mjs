import assert from 'node:assert/strict';
import { test } from 'node:test';
import { neighborExchange, villagerReply } from '../src/living-dialogue.js';

const baseLife = {
  hour: 9,
  marketOpen: true,
  fuel: 3,
  grain: 3,
  goods: [
    { id: 'bread', stock: 4 },
    { id: 'rabbit', stock: 2 },
    { id: 'herbs', stock: 2 },
    { id: 'cloth', stock: 1 },
  ],
};

test('every living villager returns grounded, contextual speech across world states', () => {
  const ids = [
    'trader', 'baker', 'hunter', 'guard', 'child', 'herbalist', 'wayfarer',
    'weaver', 'landlord', 'pilgrim', 'priest', 'runner', 'hawker', 'doomsayer',
    'prowler', 'bandit',
  ];
  for (const id of ids) {
    const reply = villagerReply({ id, activity: 'Tending work', condition: '' }, baseLife, { built: 0, bell: 0 });
    assert.ok(reply.length > 20, `${id} should have a rich reply`);
  }

  const coldOven = villagerReply({ id: 'baker', activity: 'Baking' }, { ...baseLife, fuel: 0 }, {});
  assert.match(coldOven, /cold|timber/i);

  const closedMarket = villagerReply({ id: 'trader', activity: 'Closing' }, { ...baseLife, marketOpen: false }, {});
  assert.match(closedMarket, /shut|first light/i);

  const afterBell = villagerReply({ id: 'trader', activity: 'Selling' }, baseLife, { built: 1, bell: 1 });
  assert.match(afterBell, /bell|loaves/i);

  const fever = villagerReply({ id: 'herbalist', activity: 'Resting', condition: 'Feverish' }, baseLife, {});
  assert.match(fever, /chill|mint/i);

  const commonLoaf = villagerReply({ id: 'wayfarer', activity: 'By the hearth', condition: 'Relieved' }, baseLife, {});
  assert.match(commonLoaf, /Merrit|warm/i);
});

test('neighbor exchanges return distinct two-beat conversations for shared stations', () => {
  const pairs = [
    [{ id: 'baker', name: 'Merrit' }, { id: 'trader', name: 'Nella' }],
    [{ id: 'baker', name: 'Merrit' }, { id: 'child', name: 'Pip' }],
    [{ id: 'baker', name: 'Merrit' }, { id: 'landlord', name: 'Idris' }],
    [{ id: 'pilgrim', name: 'Tavian' }, { id: 'priest', name: 'Mira' }],
    [{ id: 'hunter', name: 'Sorel' }, { id: 'wayfarer', name: 'Ruth' }],
  ];
  for (const [a, b] of pairs) {
    const lines = neighborExchange(a, b, baseLife, { bell: 0 });
    assert.ok(Array.isArray(lines) && lines.length === 2, `${a.id}+${b.id} should have two beats`);
    assert.notEqual(lines[0][0].id, lines[1][0].id);
    assert.ok(lines[0][1].length > 10 && lines[1][1].length > 10);
  }
  assert.equal(neighborExchange({ id: 'bandit', name: 'Bandit' }, { id: 'child', name: 'Pip' }, baseLife, {}), null);
});

test('Mira speaks about the loss while keeping a public vigil', () => {
  assert.match(villagerReply({ id: 'priest', condition: 'In mourning', activity: 'Keeping vigil' }, baseLife),
    /name on the board/);
});

test('Bell Night conversations stay with the gathering', () => {
  const pip = { id: 'child', activity: 'Calling the household names on Bell Night' };
  const merrit = { id: 'baker', activity: 'Keeping the oven household’s place on Bell Night' };
  assert.match(villagerReply(pip, baseLife), /One stroke for each house/);
  assert.deepEqual(neighborExchange(pip, merrit, baseLife).map(([actor]) => actor.id), ['baker', 'child']);
  assert.match(neighborExchange(pip, merrit, baseLife)[1][1], /everyone’s name/);
  assert.equal(neighborExchange(pip, { id: 'trader', activity: 'Opening the stall' }, baseLife), null);
});
