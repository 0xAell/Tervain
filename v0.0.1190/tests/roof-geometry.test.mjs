import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
import { Box3, Raycaster, Vector3 } from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import slots from '../models.json' with { type: 'json' };
import { placeholder } from '../src/models.js';

async function loadBuilding(slot) {
  const data = readFileSync(new URL('../../' + slots[slot].source, import.meta.url));
  const { scene } = await new GLTFLoader().parseAsync(new Uint8Array(data).buffer, '');
  scene.updateMatrixWorld(true);
  return scene;
}

function meshWithMaterial(building, name) {
  let result;
  building.traverse((node) => {
    if (node.material?.name === name) result = node;
  });
  assert.ok(result, name);
  return result;
}

test('the cottage stack rises past the cedar eave and meets its grounded masonry shoulder', async () => {
  const building = await loadBuilding('cottage');
  const roof = meshWithMaterial(building, 'M_Tervain_roof_cedar');
  const stone = meshWithMaterial(building, 'M_Tervain_stone_light');
  const shaft = stone.geometry.getAttribute('position');
  let wallward = Infinity;
  for (let i = 0; i < shaft.count; i++)
    if (shaft.getY(i) > 2.48) wallward = Math.min(wallward, shaft.getX(i));
  assert.ok(Number.isFinite(wallward));
  assert.ok(wallward - new Box3().setFromObject(roof, true).max.x >= 0.04);

  const masonry = [stone, meshWithMaterial(building, 'M_Tervain_stone_mid')];
  for (const y of [0.05, 1.63, 1.97, 2.29, 2.53, 3.2]) {
    const across = new Raycaster(new Vector3(4, y, -0.35), new Vector3(-1, 0, 0), 0, 0.45);
    assert.ok(across.intersectObjects(masonry, false).length > 0, 'masonry at height ' + y);
  }
});

test('the reedhouse roof leaves a fitted aperture around the chimney and flashes each edge', async () => {
  const building = await loadBuilding('reedhouse');
  const thatch = meshWithMaterial(building, 'Vale_Thatch');
  const stone = meshWithMaterial(building, 'Vale_Cobble');
  const flashing = meshWithMaterial(building, 'Vale_StoneDark');
  const stackBounds = new Box3().setFromObject(stone, true);
  const center = stackBounds.getCenter(new Vector3());
  const down = (x, z) =>
    new Raycaster(new Vector3(center.x + x, 7, center.z + z), new Vector3(0, -1, 0));

  assert.ok(Math.abs(stackBounds.min.y) < 0.001);
  for (const x of [-0.365, 0, 0.365])
    for (const z of [-0.365, 0, 0.365])
      assert.equal(down(x, z).intersectObject(thatch, false).length, 0, 'thatch within stack');

  for (const [x, z] of [[0.39, 0], [-0.39, 0], [0, 0.39], [0, -0.39]]) {
    const seam = down(x, z).intersectObject(flashing, false);
    assert.ok(seam.some(({ point }) => point.y > 4 && point.y < 5.5), 'flashing at the aperture');
    assert.ok(down(x * 1.08, z * 1.08).intersectObject(thatch, false).length > 0, 'adjacent thatch');
  }
});

test('each cottage fallback uses a grounded stack clear of the roof, with no chimney on the posthouse', () => {
  for (const slot of ['cottage', 'reedhouse']) {
    const building = placeholder(slot);
    const chimney = building.getObjectByName('Cottage chimney');
    assert.ok(chimney, slot);
    assert.ok(Math.abs(new Box3().setFromObject(chimney, true).min.y) < 0.001, slot);
    const verge = building.children
      .filter((object) => object !== chimney && object.isMesh)
      .reduce((bounds, object) => bounds.expandByObject(object, true), new Box3());
    const upperFlue = chimney.children
      .map((object) => new Box3().setFromObject(object, true))
      .filter((bounds) => bounds.max.y > 2.6 && bounds.min.y <= verge.max.y)
      .reduce((bounds, part) => bounds.union(part), new Box3());
    assert.ok(!upperFlue.isEmpty(), slot);
    assert.ok(verge.min.x - upperFlue.max.x >= 0.04, slot);
  }
  assert.equal(placeholder('posthouse').getObjectByName('Cottage chimney'), undefined);
});
