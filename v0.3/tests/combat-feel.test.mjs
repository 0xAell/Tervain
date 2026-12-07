import assert from 'node:assert/strict';
import { test } from 'node:test';
import { createCombatNumbers, keepTouchRoute } from '../src/combat-feedback.js';

function fakeElement(tag) {
  const el = {
    tagName: tag.toUpperCase(),
    id: '',
    className: '',
    textContent: '',
    hidden: false,
    dataset: {},
    style: {},
    children: [],
    parent: null,
    attributes: new Map(),
    setAttribute(k, v) { this.attributes.set(k, String(v)); },
    append(...nodes) {
      for (const n of nodes) {
        if (typeof n === 'object' && n) n.parent = this;
        this.children.push(n);
      }
    },
    remove() {
      if (!this.parent) return;
      const idx = this.parent.children.indexOf(this);
      if (idx >= 0) this.parent.children.splice(idx, 1);
      this.parent = null;
    },
  };
  return el;
}

test('createCombatNumbers spawns, projects, caps, and expires floating readouts cleanly', () => {
  const prevDoc = globalThis.document;
  const prevWin = globalThis.window;
  globalThis.document = { createElement: fakeElement };
  globalThis.window = { innerWidth: 1280, innerHeight: 720 };
  try {
    const host = fakeElement('div');
    const numbers = createCombatNumbers(host);
    const view = { visibleScreenPoint: (x, z, lift) => [640 + x * 10, 360 - lift * 20] };

    numbers.spawn({ x: 1, z: 2, text: '-7', tone: 'damage' });
    numbers.spawn({ x: 1, z: 2, text: 'CRIT -14!', tone: 'crit', critical: true });
    assert.equal(numbers.count, 2);

    const now = performance.now();
    numbers.update(now + 100, { visible: true, view, reduced: false });
    assert.equal(host.children[0].hidden, false);
    assert.equal(host.children[0].children.length, 2);

    // Cap at 6 concurrent floating numbers.
    for (let i = 0; i < 8; i++) numbers.spawn({ x: i, z: 0, text: `-${i}`, tone: 'damage' });
    assert.equal(numbers.count, 6);

    // Expire cleanly after duration.
    numbers.update(now + 5000, { visible: true, view, reduced: false });
    assert.equal(numbers.count, 0);
    assert.equal(host.children[0].hidden, true);
  } finally {
    globalThis.document = prevDoc;
    globalThis.window = prevWin;
  }
});

test('a touch reaction preview survives a refresh only while the exact route remains valid', () => {
  const cell = { q: 3, r: 4, hexes: 2, provokes: true, route: [{ x: 1, z: 1 }, { x: 2, z: 2 }] };
  const previous = { phase: 'active', turn: 'player', round: 1, residentSite: 5, cells: [cell] };
  const refreshed = structuredClone(previous);
  assert.equal(keepTouchRoute(cell, previous, refreshed), refreshed.cells[0]);
  assert.equal(keepTouchRoute(cell, previous, { ...refreshed, moving: true }), null);
  assert.equal(keepTouchRoute(cell, previous, { ...refreshed, round: 2 }), null);
  assert.equal(keepTouchRoute(cell, previous, { ...refreshed, turn: 'enemy' }), null);
  refreshed.cells[0].route[0].z += 1;
  assert.equal(keepTouchRoute(cell, previous, refreshed), null);
});
