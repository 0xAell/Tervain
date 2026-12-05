import * as T from 'three';
import { capLightColors } from './river-models.js';

const turn = Math.PI * 2;
const amber = new T.Color(0xf5b56c);

// Bank, distance along the stream, distance inland, scale, color.
// The tallest colonies frame the ferry pool and leave both bridge approaches clear.
const colonies = [
  [-1, 5.1, 0.7, 1.12, 0],
  [1, -3.8, 0.68, 1.28, 0],
  [-1, -4.2, 0.8, 0.73, 1],
  [1, 6.9, 0.67, 0.82, 2],
  [-1, 11.4, 0.6, 0.58, 2],
  [1, -10.1, 0.66, 0.66, 1],
  [-1, -13.9, 0.7, 0.58, 0],
  [-1, 6.55, 4.85, 0.48, 1],
];
const satellites = [
  [-0.66, 0.42, 0.49],
  [0.76, -0.46, 0.34],
  [-0.42, -0.66, 0.23],
];

export function riverLights(core) {
  const groves = colonies.map(([side, z, offset, scale, variant]) => {
    const center = core.RiverCenter(z);
    const x = center + side * (-core.Bank(center, z) + offset);
    return { x, z, side, scale, variant };
  });
  const lights = groves.map(({ x, z, scale, variant }) => ({
    x,
    z,
    radius: 2.75 * scale + 0.65,
    strength: 0.8,
    color: capLightColors[variant],
  }));
  for (const [x, z, radius, strength] of [
    [-11, -4.94, 3.5, 0.4],
    [10.8, -7.05, 3, 0.38],
    [15.8, 4, 3, 0.32],
    [12, -3.8, 2.45, 0.27],
    [-3.35, -1.6, 2.6, 0.32],
    [6.34, 1.56, 2.6, 0.32],
    [1.1, 5.6, 2, 0.52],
  ]) {
    lights.push({ x, z, radius, strength, color: amber });
  }
  return { groves, lights };
}

export function lightAt(lights, x, z, target) {
  target.setRGB(0, 0, 0);
  for (const light of lights) {
    const dx = x - light.x,
      dz = z - light.z;
    const falloff = 1 - (dx * dx + dz * dz) / (light.radius * light.radius);
    if (falloff > 0) {
      const weight = falloff * falloff * light.strength;
      target.r += light.color.r * weight;
      target.g += light.color.g * weight;
      target.b += light.color.b * weight;
    }
  }
  return target;
}

function driftingLights(core, groves, modelHeight) {
  const positions = [],
    colors = [],
    effects = [];
  const random = core.Dressing(7819, 720);
  let next = 0;
  function dot(x, y, z, c, size, phase, halo) {
    positions.push(x, y, z);
    colors.push(c.r, c.g, c.b);
    effects.push(size, phase, halo);
  }
  for (const g of groves) {
    const y = core.Height(g.x, g.z),
      color = capLightColors[g.variant];
    dot(g.x, y + modelHeight * 0.82 * g.scale, g.z, color, 3.4 * g.scale, 0.8, 1);
    for (let i = 0; i < 13; i++) {
      const a = random[next++] * turn,
        radius = (0.25 + random[next++]) * g.scale;
      const dx = Math.cos(a) * radius,
        dz = Math.sin(a) * radius;
      dot(
        g.x + dx,
        y + 0.26 + random[next++] * 2 * g.scale,
        g.z + dz,
        color,
        0.041 + random[next++] * 0.047,
        random[next++] * turn,
        0,
      );
    }
  }
  const geometry = new T.BufferGeometry();
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new T.Float32BufferAttribute(colors, 3));
  geometry.setAttribute('effect', new T.Float32BufferAttribute(effects, 3));
  const material = new T.ShaderMaterial({
    uniforms: { time: { value: 0 }, pixels: { value: 700 } },
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `
      uniform float time, pixels; attribute vec3 effect; varying vec3 tint; varying float strength, halo;
      void main(){
        halo=effect.z; float p=effect.y; vec3 v=position;
        v+=vec3(.14*sin(time*.44+p),.15*sin(time*.55+p*2.),.10*cos(time*.34+p))*(1.-halo);
        vec4 mv=modelViewMatrix*vec4(v,1.);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(pixels*effect.x/max(1.,-mv.z),1.3,90.);
        tint=color; strength=(.55+.28*sin(p+time*.63))*(1.-smoothstep(20.,65.,-mv.z));
      }`,
    fragmentShader: `
      varying vec3 tint; varying float strength, halo;
      void main(){
        float d=length(gl_PointCoord*2.-1.); if(d>=1.)discard;
        float falloff=1.-d; float alpha=mix(falloff*.94,falloff*falloff*.40,halo);
        gl_FragColor=vec4(tint,alpha*strength);
        #include <colorspace_fragment>
      }`,
  });
  const points = new T.Points(geometry, material);
  points.renderOrder = 3;
  points.frustumCulled = false;
  return points;
}

// One short fan of lit droplets at the trout's re-entry, sharing the ripple's clock.
function spray() {
  const drops = new T.InstancedMesh(
    new T.OctahedronGeometry(1, 0),
    new T.MeshBasicMaterial({ color: 0xb8f4df, toneMapped: false }),
    12,
  );
  drops.frustumCulled = false;
  drops.instanceMatrix.setUsage(T.DynamicDrawUsage);
  return drops;
}
const swimPeriod = 13.5,
  landing = 0.61;
function swimPoint(core, phase, target) {
  const a = phase * turn;
  const z = 3.65 + 3.25 * Math.sin(a) + 0.52 * Math.sin(2 * a - 0.3);
  // Keep the western turn clear of the skiff, including the length of the tail.
  return target.set(core.RiverCenter(z) + 0.76 + 0.66 * Math.cos(a + 0.36), z);
}

export class RiverLife {
  constructor(scene, decor, core, models, groves, water) {
    this.core = core;
    this.water = water;
    for (const [i, g] of groves.entries()) {
      const place = (x, z, scale, yaw) => {
        const model = models.make('riverCap', { variant: g.variant });
        model.position.set(x, core.Height(x, z) - 0.025, z);
        model.scale.setScalar(scale);
        model.rotation.y = yaw;
        decor.add(model);
      };
      place(g.x, g.z, g.scale, i * 1.87);
      for (const [dx, dz, size] of satellites)
        place(g.x + g.side * dx * g.scale, g.z + dz * g.scale, g.scale * size, i + dx * 4);
    }
    this.motes = driftingLights(core, groves, models.slots.riverCap.height);
    scene.add(this.motes);
    this.trout = models.make('riverTrout', { animated: true });
    this.tail = this.trout.getObjectByName('TervainTroutTail');
    scene.add(this.trout);
    this.reduced = matchMedia('(prefers-reduced-motion: reduce)');
    this.here = new T.Vector2();
    this.ahead = new T.Vector2();
    this.landed = new T.Vector2();
    swimPoint(core, landing, this.landed);
    this.drops = spray();
    this.dropPose = new T.Object3D();
    scene.add(this.drops);
  }
  frame(time, dt, pixels) {
    const reduced = this.reduced.matches,
      phase = (time / swimPeriod + 0.17) % 1;
    const here = swimPoint(this.core, phase, this.here);
    const direction = swimPoint(this.core, phase + 0.002, this.ahead)
      .sub(here)
      .normalize();
    // The trout stays in the stream throughout the loop. Its back breaks the same water plane that draws its wake.
    const airborne = T.MathUtils.clamp((phase - 0.38) / (landing - 0.38), 0, 1);
    const arch = Math.sin(Math.PI * airborne);
    const lift = arch * arch * (reduced ? 0.16 : 0.77);
    this.trout.position.set(here.x, -0.405 + lift, here.y);
    this.trout.rotation.order = 'YXZ';
    this.trout.rotation.y = Math.atan2(direction.x, direction.y);
    this.trout.rotation.x = (reduced ? -0.08 : -0.34) * Math.sin(airborne * turn);
    this.trout.rotation.z = Math.sin(phase * turn) * 0.075;
    if (this.tail) this.tail.rotation.y = Math.sin(time * 6.4) * 0.31;
    this.trout.userData.animate?.('swim', dt);
    const u = this.water.material.uniforms;
    u.swimmer.value.set(here.x, here.y, direction.x, direction.y);
    const age = ((phase - landing + 1) % 1) * swimPeriod;
    u.splash.value.set(this.landed.x, this.landed.y, age, reduced ? 0.2 : 1);
    this.drops.visible = !reduced && age < 0.68;
    if (this.drops.visible) {
      for (let i = 0; i < this.drops.count; i++) {
        const a = i * 2.39996,
          life = 0.43 + 0.22 * (0.5 + 0.5 * Math.sin(i * 3));
        const u = Math.min(1, age / life),
          r = 0.08 + age * (0.58 + 0.43 * (i % 3));
        const pose = this.dropPose;
        pose.position.set(
          this.landed.x + Math.cos(a) * r,
          0.01 + 4 * u * (1 - u) * (0.18 + 0.13 * (i % 4)),
          this.landed.y + Math.sin(a) * r,
        );
        pose.scale.set(0.025, 0.046, 0.025).multiplyScalar(1 - u * u);
        pose.updateMatrix();
        this.drops.setMatrixAt(i, pose.matrix);
      }
      this.drops.instanceMatrix.needsUpdate = true;
    }
    this.motes.material.uniforms.pixels.value = pixels;
    this.motes.material.uniforms.time.value = reduced ? 0 : time;
    const justLanded = this.lastSplashAge !== undefined && age < this.lastSplashAge;
    this.lastSplashAge = age;
    return justLanded;
  }
}
