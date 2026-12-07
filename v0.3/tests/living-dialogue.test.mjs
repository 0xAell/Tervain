import assert from 'node:assert/strict';
import { test } from 'node:test';
import { neighborExchange, villagerReply } from '../src/living-dialogue.js';

const baseLife = {
  hour: 9, hours: 9,
  events: [{ actor: "landlord", kind: "rent", hour: 6.92 }],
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
    [{ id: 'hunter', name: 'Sorel', activity: 'Resting by the carters’ fire' }, { id: 'wayfarer', name: 'Ruth' }],
  ];
  for (const [a, b] of pairs) {
    const lines = neighborExchange(a, b, baseLife, { bell: 0 });
    assert.ok(Array.isArray(lines) && lines.length === 2, `${a.id}+${b.id} should have two beats`);
    assert.notEqual(lines[0][0].id, lines[1][0].id);
    assert.ok(lines[0][1].length > 10 && lines[1][1].length > 10);
  }
  assert.equal(neighborExchange({ id: 'baker' }, { id: 'landlord' }, { ...baseLife, events: [] }), null);
  assert.equal(neighborExchange({ id: 'hunter', activity: 'Handing over the catch' }, { id: 'wayfarer' }, baseLife), null);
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

test('Westbank conversations distinguish pending, completed, and missed market handoffs', () => {
  const nella = { id: 'trader' };
  const ruth = { id: 'wayfarer' };
  const sorel = { id: 'hunter', carry: 'rabbit' };
  const atCounter = { ...baseLife, hours: 13.4, vendorAtCounter: true, commonLoafReserved: true };
  assert.match(neighborExchange(nella, ruth, atCounter)[1][1], /Wait here/);
  assert.equal(neighborExchange(nella, ruth, { ...atCounter, vendorAtCounter: false }), null);
  assert.match(neighborExchange(nella, ruth, { ...atCounter, commonLoafReserved: false })[1][1], /nothing set aside/);
  const gift = { actor: 'wayfarer', good: 'bread', kind: 'gift', hour: 13.37 };
  assert.match(neighborExchange(nella, ruth, { ...atCounter, events: [gift], commonLoafReserved: false })[0][1], /linen back/);
  assert.match(neighborExchange(nella, sorel, atCounter)[0][1], /hold these/);
  const delivery = { actor: 'hunter', good: 'rabbit', kind: 'delivery', hour: 13.38 };
  assert.match(neighborExchange(nella, sorel, { ...atCounter, events: [delivery] })[1][1], /pennies/);
  assert.match(neighborExchange(nella, sorel, { ...atCounter, hours: 37.4, events: [delivery] })[0][1], /hold these/);
});


test('Ossa distinguishes the complaint itself from the shift he finishes after it clears', () => {
  const guard = { id: 'guard', activity: 'Walking the notice lane on watch', condition: 'On the notice watch' };
  assert.match(villagerReply(guard, { ...baseLife, tradeRestriction: 'Trade withheld' }), /Read the notice board/);
  assert.match(villagerReply(guard, baseLife), /finish this round/);
  assert.match(villagerReply({ ...guard, condition: 'Watchful', activity: 'Checking the stall after the missing loaf' }, baseLife),
    /Someone lifted an oat loaf/);
});

test('Sorel talks about keeping the unsold catch instead of offering it again', () => {
  const returnTrip = { id: 'hunter', unsoldCargo: true, carry: 'rabbit', carryCount: 2 };
  assert.match(villagerReply(returnTrip, baseLife), /couldn’t take the whole catch/);
  assert.match(villagerReply({ ...returnTrip, unsoldCargo: false }, baseLife), /Nella’s hooks/);
});
