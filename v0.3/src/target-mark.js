import { BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, Shape, ShapeGeometry } from 'three';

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
    attach(parent) {
      parent.add(mesh);
      last = null;
    },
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

export function makeObjectHighlight(colors) {
  const cache = new WeakMap();
  const originals = new Map();
  let activeRoot, activeMode;

  function edged(material, mode) {
    if (!material?.isMeshStandardMaterial || material.transparent) return material;
    let tones = cache.get(material);
    if (!tones) cache.set(material, tones = new Map());
    if (tones.has(mode)) return tones.get(mode);
    const highlighted = material.clone();
    const tint = new Color(colors[mode]);
    const strength = { selected: .33, hover: .24, nearby: .19 }[mode];
    highlighted.customProgramCacheKey = () => material.customProgramCacheKey() + '|vale-focus';
    highlighted.onBeforeCompile = (shader, renderer) => {
      // Keep the timber grain and stone detail of the original material.
      material.onBeforeCompile.call(highlighted, shader, renderer);
      shader.uniforms.valeEdgeColor = { value: tint };
      shader.uniforms.valeEdgeStrength = { value: strength };
      shader.fragmentShader = 'uniform vec3 valeEdgeColor; uniform float valeEdgeStrength;\n' +
        shader.fragmentShader.replace('#include <opaque_fragment>', `
          float valeFacing = clamp(abs(dot(normalize(normal), normalize(vViewPosition))), 0.0, 1.0);
          float valeEdge = pow(1.0 - valeFacing, 2.0);
          outgoingLight += valeEdgeColor * valeEdgeStrength * (0.16 + 0.84 * valeEdge);
          #include <opaque_fragment>`);
    };
    tones.set(mode, highlighted);
    return highlighted;
  }

  return {
    set(root, mode) {
      if (activeRoot === root && activeMode === mode) return;
      for (const [mesh, material] of originals) mesh.material = material;
      originals.clear();
      activeRoot = root;
      activeMode = mode;
      root?.traverse((mesh) => {
        if (!mesh.isMesh) return;
        const material = mesh.material;
        const highlighted = Array.isArray(material)
          ? material.map((item) => edged(item, mode)) : edged(material, mode);
        if (highlighted === material) return;
        originals.set(mesh, material);
        mesh.material = highlighted;
      });
    },
  };
}

export function makeObjectiveChevron(scene, color) {
  const marker = new Group();
  const shape = new Shape();
  shape.moveTo(-0.195, 0.088);
  shape.lineTo(0, -0.045);
  shape.lineTo(0.195, 0.088);
  shape.lineTo(0.195, -0.014);
  shape.lineTo(0, -0.149);
  shape.lineTo(-0.195, -0.014);
  shape.closePath();
  const geometry = new ShapeGeometry(shape);
  const shadow = new Mesh(geometry, new MeshBasicMaterial({ color: '#25372d', toneMapped: false }));
  shadow.scale.setScalar(1.19);
  shadow.position.z = -0.009;
  marker.add(shadow, new Mesh(geometry, new MeshBasicMaterial({ color, toneMapped: false })));
  marker.visible = false;
  scene.add(marker);
  return marker;
}
