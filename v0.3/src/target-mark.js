import { BufferAttribute, BufferGeometry, DoubleSide, Mesh, MeshBasicMaterial } from 'three';

const sides = 6;
const turn = (2 * Math.PI) / sides;
const gap = 0.115;

// Leave gaps between the sides so the mark reads as a target, even with the grid visible.
function outline() {
  const points = [];
  for (let side = 0; side < sides; side++) {
    const angle = Math.PI / 2 + side * turn;
    const x = Math.cos(angle), z = Math.sin(angle);
    const nextX = Math.cos(angle + turn), nextZ = Math.sin(angle + turn);
    points.push(
      [x + (nextX - x) * gap, z + (nextZ - z) * gap],
      [nextX + (x - nextX) * gap, nextZ + (z - nextZ) * gap],
    );
  }
  return points;
}

const ends = outline();

export function makeTargetMark(scene, groundAt, color, selected) {
  const geometry = new BufferGeometry();
  const positions = new BufferAttribute(new Float32Array(sides * 4 * 3), 3);
  const index = [];
  for (let a = 0; a < sides * 4; a += 4) index.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
  geometry.setIndex(index);
  geometry.setAttribute('position', positions);
  const material = new MeshBasicMaterial({
    color,
    side: DoubleSide,
    opacity: selected ? 0.95 : 0.76,
    transparent: true,
    depthWrite: false,
    toneMapped: false,
  });
  const mesh = new Mesh(geometry, material);
  mesh.visible = false;
  mesh.frustumCulled = false;
  // Keep selection marks above grid paint and below the construction ghost.
  mesh.renderOrder = 2;
  scene.add(mesh);
  const width = selected ? 0.065 : 0.044;
  let last;

  return {
    setOpacity(opacity) { material.opacity = opacity; },
    set(anchor) {
      mesh.visible = !!anchor;
      if (!anchor) {
        last = null;
        return;
      }
      const { x, z, radius, floor } = anchor;
      if (last && Math.hypot(last.x - x, last.z - z) < 0.025 && last.radius === radius &&
          last.floor === floor) return;
      for (let i = 0; i < ends.length; i++) {
        const [dx, dz] = ends[i];
        for (let row = 0; row < 2; row++) {
          const distance = radius - row * width;
          const px = x + dx * distance, pz = z + dz * distance;
          const y = Math.max(groundAt(px, pz), floor ?? -Infinity);
          positions.setXYZ(i * 2 + row, px, y + 0.042, pz);
        }
      }
      positions.needsUpdate = true;
      last = anchor;
    },
  };
}
