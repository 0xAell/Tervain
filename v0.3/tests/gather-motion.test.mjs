import assert from 'node:assert/strict';
import { test } from 'node:test';
import { gatherWorkPhase } from '../src/gather-motion.js';

test('gather tools wind up at different rates and meet the same contact at cycle completion', () => {
  const tools = [0, 1, 2, 3];
  assert.equal(new Set(tools.map(tool => gatherWorkPhase(.3, tool))).size, tools.length);
  for (const tool of tools) {
    assert.equal(gatherWorkPhase(0, tool), .5);
    assert.equal(gatherWorkPhase(1, tool), .5);
    assert.ok(gatherWorkPhase(.99, tool) > .46);
  }
  assert.ok(gatherWorkPhase(.58, 2) > .9, 'the pick is still raised while reeds are cutting');
  assert.ok(gatherWorkPhase(.58, 3) < .1);
});
