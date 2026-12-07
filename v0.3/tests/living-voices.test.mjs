import assert from 'node:assert/strict';
import test from 'node:test';
import { livingCaptionMs, livingExchangeLine, livingLine } from '../src/living-voices.js';

import { neighborExchange } from '../src/living-dialogue.js';

const trader = { id: 'trader', visible: true, activity: 'Watching the stall' };
const stall = (stock, grain, marketOpen = true, events = []) =>
  ({ day: 1, marketOpen, grain, events, goods: [{ id: 'bread', stock }] });

test('the trader only offers fresh bread while the stall is open and has loaves', () => {
  assert.equal(livingLine(trader, undefined, '', stall(2, 1)).cue, 'open');
  assert.equal(livingLine(trader, undefined, '', stall(2, 1, false)), null);
  assert.equal(livingLine(trader, undefined, '', stall(0, 1)), null);
  assert.equal(livingLine(trader, undefined, '', stall(0, 0)), null);
  assert.equal(livingLine(trader, undefined, '', stall(0, 0, true, [{ kind: 'bake-skipped', hour: 7.42 }])).cue, 'shortage');
});

test('market voices follow the actor, transaction, and delivered quantity', () => {
  const hunter = { id: 'hunter', visible: true, activity: 'Handing over the catch' };
  const delivery = { kind: 'delivery', actor: 'hunter', good: 'rabbit', quantity: 3 };
  assert.equal(livingLine(hunter, delivery).cue, 'return');
  assert.equal(livingLine(hunter, { ...delivery, quantity: 4 }).cue, 'delivery');
  assert.equal(livingLine(trader, delivery), null);
  assert.equal(livingLine(trader, { kind: 'barter', actor: 'player', good: 'bread' }).cue, 'sale');
  assert.equal(livingLine(trader, { kind: 'gift', actor: 'wayfarer', good: 'bread' }), null);
});

test('sleepers and pilgrims already at the shrine stay quiet', () => {
  assert.equal(livingLine({ id: 'wayfarer', visible: true, activity: 'Sleeping in the wagon shelter' }), null);
  assert.equal(livingLine({ id: 'pilgrim', visible: true, activity: 'Keeping vigil at the shrine' }), null);
  assert.equal(livingLine({ id: 'pilgrim', visible: true, activity: 'Coming down the west road' }).cue, 'arrival');
});

test('recorded greetings yield to specific outcomes in a resident’s day', () => {
  const visitor = { visible: true, activity: 'At the market' };
  const ruth = { ...visitor, id: 'wayfarer' };
  assert.ok(livingLine(ruth));
  assert.equal(livingLine({ ...ruth, condition: 'Relieved' }), null);
  assert.equal(livingLine({ ...ruth, condition: 'Hungry' }), null);
  assert.equal(livingLine({ ...visitor, id: 'child', carry: 'bread' }), null);
  assert.equal(livingLine({ ...visitor, id: 'herbalist', condition: 'Feverish' }), null);
  assert.equal(livingLine({ ...visitor, id: 'hunter', activity: 'Resting by the carters’ fire' }), null);
  assert.equal(livingLine(trader, undefined, '', { ...stall(3, 2), vendorAtCounter: false }), null);
  assert.equal(livingLine(trader, undefined, '', { ...stall(3, 2), tradeRestriction: 'Trade suspended' }), null);
});

test('prompted conversations use the matching contextual recording', () => {
  const visitor = { visible: true, activity: 'At the market' };
  const samples = [
    [{ ...visitor, id: 'wayfarer', condition: 'Relieved' }, 'loaf-received'],
    [{ ...visitor, id: 'wayfarer', condition: 'Hungry' }, 'loaf-missed'],
    [{ ...visitor, id: 'child', carry: 'bread' }, 'house-loaf'],
    [{ ...visitor, id: 'herbalist', condition: 'Feverish', activity: 'Resting beside the garden' }, 'fever'],
    [{ ...visitor, id: 'pilgrim', condition: 'Troubled' }, 'false-toll'],
    [{ ...visitor, id: 'hunter', activity: 'Resting by the carters’ fire' }, 'hearth'],
    [trader, 'setting-up', { ...stall(3, 2), vendorAtCounter: false }],
    [trader, 'trade-held', { ...stall(3, 2), tradeRestriction: 'Trade suspended' }],
  ];
  for (const [actor, cue, life] of samples) {
    assert.equal(livingLine(actor, undefined, '', life), null);
    assert.equal(livingLine(actor, undefined, '', life, true)?.cue, cue);
  }
  assert.equal(livingLine({ ...visitor, id: 'wayfarer' }, undefined, 'vale-wayfarer-rest')?.cue, 'rest');
});

test('resident captions remain readable through a delayed recording', () => {
  const line = livingLine({ id: 'wayfarer', visible: true, condition: 'Relieved', activity: 'Carrying bread' },
    undefined, '', undefined, true);
  assert.ok(livingCaptionMs(line.text, line) - 550 >= (line.durationSeconds + 1.5) * 1000);
  assert.equal(livingCaptionMs('Hello.'), 3400);
  assert.ok(livingCaptionMs(line.text) > 5500);
});

test('every authored neighbor exchange has a recording for each speaker and outcome', () => {
  const pairs = ['baker+trader', 'hunter+trader', 'herbalist+trader', 'trader+weaver', 'pilgrim+trader',
    'child+trader', 'trader+wayfarer', 'baker+landlord', 'baker+child', 'pilgrim+priest', 'hunter+wayfarer'];
  const receipts = [
    ['baker', 'delivery', 'bread'], ['hunter', 'delivery', 'rabbit'], ['herbalist', 'delivery', 'herbs'],
    ['weaver', 'purchase', 'rabbit'], ['pilgrim', 'purchase', 'bread'], ['child', 'purchase', 'bread'],
    ['wayfarer', 'gift', 'bread'], ['landlord', 'rent', ''],
  ].map(([actor, kind, good]) => ({ actor, kind, good, hour: 10 }));
  const played = new Set();
  for (const pair of pairs) {
    for (const activity of ['Resting by the hearth', 'At Bell Night']) {
      const [a, b] = pair.split('+').map(id => ({ id, activity, carry: id === 'hunter' ? 'rabbit' : 'cloth' }));
      for (const events of [[], receipts]) {
        for (const bell of [false, true]) {
          for (const commonLoafReserved of [false, true]) {
            const life = { ...stall(2, 1, true, events), hours: 10.01, commonLoafReserved };
            for (const [person, text] of neighborExchange(a, b, life, { bell }) ?? []) {
              const line = livingExchangeLine(person.id, text);
              assert.equal(line?.text, text, pair);
              assert.equal(livingExchangeLine(person.id, text + '!'), null);
              played.add(line.clip);
            }
          }
        }
      }
    }
  }
  assert.equal(played.size, 39);
});


test('Ossa’s generic recorded patrol greeting does not replace a contextual reply', () => {
  const guard = { id: 'guard', visible: true, activity: 'Watching the market lane', condition: 'Watchful' };
  assert.equal(livingLine(guard, undefined, '', { hour: 8 }, true).cue, 'patrol');
  assert.equal(livingLine(guard, undefined, '', { hour: 8, tradeRestriction: 'Trade withheld' }, true), null);
  assert.equal(livingLine({ ...guard, condition: 'On the notice watch' }, undefined, '', { hour: 8 }, true), null);
});
